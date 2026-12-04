import type {
  AnomalyLabel,
  AnomalyTypology,
  AnomalyTypologyDetail,
  Box,
  Detection,
  DetectionDto,
  DetectionProposal,
  DetectionTypeInfo,
  DetectionValuesDto,
  ImageSize,
  LabelTable,
  ReviewStatusInfo,
  ServerReviewState,
  UrgencyInfo,
  ValueOf,
} from "./types";

/**
 * Classes du périmètre, dans l'ordre déclaré côté service d'inférence
 * (`inference/app/config.py`). Toute évolution doit rester synchronisée.
 */
export const DetectionLabel = {
  TOOTH: "tooth",
  CARIES: "caries",
  DEEP_CARIES: "deep_caries",
  PERIAPICAL_LESION: "periapical_lesion",
  IMPACTED_TOOTH: "impacted_tooth",
} as const;

/** Classe de détection (valeur de `DetectionLabel`). */
export type DetectionLabel = ValueOf<typeof DetectionLabel>;

/**
 * Présentation de chaque classe (palette Okabe-Ito, lisible par les
 * daltoniens). La couleur n'est jamais seule : nom et abréviation l'accompagnent.
 * `cls` est la classe CSS de la pastille (`.det-*`, cf. `detection.css`).
 */
export const DETECTION_TYPES: LabelTable<DetectionLabel, DetectionTypeInfo> = {
  [DetectionLabel.TOOTH]: { label: "Dent (numéro FDI)", short: "Dent", abbr: "FDI", cls: "det-tooth", color: "#56B4E9" },
  [DetectionLabel.CARIES]: { label: "Carie", short: "Carie", abbr: "C", cls: "det-caries", color: "#F0E442" },
  [DetectionLabel.DEEP_CARIES]: { label: "Carie profonde", short: "Carie profonde", abbr: "CP", cls: "det-deep", color: "#D55E00" },
  [DetectionLabel.PERIAPICAL_LESION]: { label: "Lésion péri-apicale", short: "Lésion péri-apicale", abbr: "LPA", cls: "det-periapical", color: "#CC79A7" },
  [DetectionLabel.IMPACTED_TOOTH]: { label: "Dent incluse", short: "Dent incluse", abbr: "DI", cls: "det-impacted", color: "#009E73" },
};

/**
 * Degré d'urgence INDICATIF d'un type d'anomalie (sprint 7) : ordre de
 * priorité de la relecture, jamais un diagnostic. L'urgence réelle dépend de
 * l'examen clinique et des symptômes du patient.
 */
export const Urgency = { HIGH: "high", MEDIUM: "medium", LOW: "low" } as const;

/** Degré d'urgence indicatif (valeur de `Urgency`). */
export type Urgency = ValueOf<typeof Urgency>;

export const URGENCY: Readonly<Record<Urgency, UrgencyInfo>> = {
  [Urgency.HIGH]: { label: "Prioritaire", rank: 0, hint: "à examiner en premier" },
  [Urgency.MEDIUM]: { label: "À programmer", rank: 1, hint: "prise en charge à planifier" },
  [Urgency.LOW]: { label: "À surveiller", rank: 2, hint: "suivi selon les symptômes" },
};

/**
 * Typologie des anomalies (sprint 7) : définition courte, urgence indicative
 * et forme de la marque. La forme double la couleur : deux types restent
 * distincts en niveaux de gris (carie profonde et dent incluse ont presque la
 * même luminance) et pour les daltoniens.
 */
export const ANOMALY_TYPOLOGY: LabelTable<AnomalyLabel, AnomalyTypology> = {
  [DetectionLabel.CARIES]: {
    definition: "Perte de minéral de l'émail ou de la dentine : zone sombre (radio-claire) de la couronne, à distance de la pulpe.",
    urgency: Urgency.MEDIUM,
    shape: "circle",
  },
  [DetectionLabel.DEEP_CARIES]: {
    definition: "Carie qui atteint la dentine profonde, au contact ou tout près de la pulpe : risque d'atteinte pulpaire.",
    urgency: Urgency.HIGH,
    shape: "square",
  },
  [DetectionLabel.PERIAPICAL_LESION]: {
    definition: "Zone sombre autour de l'extrémité d'une racine (apex), le plus souvent liée à une infection d'origine pulpaire.",
    urgency: Urgency.HIGH,
    shape: "diamond",
  },
  [DetectionLabel.IMPACTED_TOOTH]: {
    definition: "Dent restée dans l'os ou la gencive, qui n'a pas fait son éruption (souvent une dent de sagesse).",
    urgency: Urgency.LOW,
    shape: "triangle",
  },
};

/** Typologie d'un type d'anomalie, ou null (dent, classe inconnue). */
export function anomalyTypology(label: string): AnomalyTypologyDetail | null {
  const t = ANOMALY_TYPOLOGY[label];
  return t ? { ...t, urgencyText: URGENCY[t.urgency].label } : null;
}

/** Infobulle d'un type : nom, définition, urgence indicative. */
export function typeTooltip(label: string): string {
  const t = anomalyTypology(label);
  const name = detectionType(label).label;
  return t ? `${name} — ${t.definition} Urgence indicative : ${t.urgencyText.toLowerCase()}.` : name;
}

/** Les quatre anomalies, dans l'ordre d'affichage de la maquette. */
export const ANOMALY_LABELS: readonly AnomalyLabel[] = [
  DetectionLabel.CARIES,
  DetectionLabel.DEEP_CARIES,
  DetectionLabel.PERIAPICAL_LESION,
  DetectionLabel.IMPACTED_TOOTH,
];

/** Statut de relecture d'une détection (« added » : tracée par le praticien, retenue). */
export const ReviewStatus = {
  PENDING: "pending",
  VALIDATED: "validated",
  CORRECTED: "corrected",
  REJECTED: "rejected",
  ADDED: "added",
} as const;

/** Statut de relecture affiché (valeur de `ReviewStatus`). */
export type ReviewStatus = ValueOf<typeof ReviewStatus>;

export const REVIEW_STATUS: Readonly<Record<ReviewStatus, ReviewStatusInfo>> = {
  [ReviewStatus.PENDING]: { label: "À revoir", tone: "warning" },
  [ReviewStatus.VALIDATED]: { label: "Validée", tone: "success" },
  [ReviewStatus.CORRECTED]: { label: "Corrigée", tone: "info" },
  [ReviewStatus.REJECTED]: { label: "Rejetée", tone: "danger" },
  [ReviewStatus.ADDED]: { label: "Ajoutée par le praticien", tone: "primary" },
};

/** État serveur → statut affiché. */
const STATUS_OF_STATE: LabelTable<ServerReviewState, ReviewStatus> = {
  a_revoir: ReviewStatus.PENDING,
  validee: ReviewStatus.VALIDATED,
  corrigee: ReviewStatus.CORRECTED,
  rejetee: ReviewStatus.REJECTED,
};

/** Verdicts envoyés au serveur. */
export const Verdict = { VALIDATE: "valider", CORRECT: "corriger", REJECT: "rejeter" } as const;

/** Verdict envoyé au serveur (valeur de `Verdict`). */
export type Verdict = ValueOf<typeof Verdict>;

/** Statut d'une détection d'après son état serveur et son origine. */
export function reviewStatus(etat: string, fromUser: boolean): ReviewStatus {
  const status = STATUS_OF_STATE[etat] ?? ReviewStatus.PENDING;
  return fromUser && status === ReviewStatus.VALIDATED ? ReviewStatus.ADDED : status;
}

const round6 = (v: number): number => Math.round(v * 1e6) / 1e6;

/**
 * Cadre en pixels de l'image → fractions (0 à 1) attendues par le serveur,
 * borné à l'image : un cadre qui déborde est ramené dedans, jamais refusé
 * pour quelques pixels.
 */
export function toFractionBox(box: Box, imageWidth: number, imageHeight: number): Box {
  const x0 = Math.min(Math.max(box.x, 0), imageWidth);
  const y0 = Math.min(Math.max(box.y, 0), imageHeight);
  const x1 = Math.min(Math.max(box.x + box.w, 0), imageWidth);
  const y1 = Math.min(Math.max(box.y + box.h, 0), imageHeight);
  return { x: round6(x0 / imageWidth), y: round6(y0 / imageHeight), w: round6((x1 - x0) / imageWidth), h: round6((y1 - y0) / imageHeight) };
}

/** Toute classe autre que `tooth` est une anomalie à signaler au praticien. */
export function isAnomaly(label: string): boolean {
  return label !== DetectionLabel.TOOTH;
}

export function detectionType(label: string): DetectionTypeInfo {
  return DETECTION_TYPES[label] ?? { label, short: label, abbr: "?", cls: "", color: "#94A3B8" };
}

export function detectionLabelText(label: string): string {
  return detectionType(label).label;
}

/**
 * DTO backend → modèle applicatif. Le serveur stocke les boîtes en FRACTIONS
 * de l'image (0 à 1) ; on les ramène ici aux pixels de l'image (`imageWidth`
 * × `imageHeight`), repère de la visionneuse : zoom et redimensionnement
 * n'ont alors aucun effet sur l'alignement.
 */
export function normalizeDetection(dto: DetectionDto, { imageWidth = 1, imageHeight = 1 }: ImageSize = {}): Detection {
  const fromUser = dto.source === "human" || dto.source === "user";
  const px = (v: DetectionValuesDto): Pick<DetectionProposal, "x" | "y" | "width" | "height"> => ({ x: v.x * imageWidth, y: v.y * imageHeight, width: v.w * imageWidth, height: v.h * imageHeight });
  const proposal: DetectionProposal | null = dto.proposition ? { label: dto.proposition.label, fdi: dto.proposition.fdi ?? null, ...px(dto.proposition) } : null;
  return {
    id: dto.id,
    label: dto.label,
    fdi: dto.fdi ?? null,
    // Confiance en pourcentage entier ; null pour un ajout du praticien.
    confidence: fromUser ? null : Math.round((dto.confidence ?? 0) * 100),
    // Confiance exacte (fraction), pour les seuils d'exploitation : l'arrondi au
    // pourcent ferait passer 0,245 au-dessus d'un seuil de 0,25.
    score: fromUser ? null : dto.confidence ?? 0,
    x: dto.x * imageWidth,
    y: dto.y * imageHeight,
    width: dto.w * imageWidth,
    height: dto.h * imageHeight,
    modelVersion: dto.model_version ?? "",
    source: fromUser ? "user" : "ai",
    // Numérotation (sprint 7) : rang appris (dent), dent porteuse (anomalie), numéro à vérifier.
    rank: dto.rang ?? null,
    toothId: dto.dent_id ?? null,
    doubtful: Boolean(dto.douteux),
    status: dto.etat ? reviewStatus(dto.etat, fromUser) : fromUser ? ReviewStatus.ADDED : dto.reviewed ? ReviewStatus.VALIDATED : ReviewStatus.PENDING,
    // Relecture : commentaire du verdict courant, auteur, proposition d'origine, historique.
    comment: dto.commentaire ?? "",
    reviewedBy: dto.revu_par_nom ?? null,
    reviewedAt: dto.revu_le ?? null,
    proposal,
    history: (dto.verdicts ?? []).map((v) => ({
      action: v.action,
      label: v.label,
      fdi: v.fdi ?? null,
      comment: v.commentaire ?? "",
      author: v.auteur_nom ?? null,
      at: v.cree_le,
      cancelledAt: v.annule_le ?? null,
    })),
  };
}
