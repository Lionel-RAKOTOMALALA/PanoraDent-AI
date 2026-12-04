import { DetectionLabel, PANO_H, PANO_TEETH, PANO_W, panoBoxFor } from "@/entities/detection/@x/analysis";
import type { Box, Detection } from "@/entities/detection/@x/analysis";
import { demoAnalysis, demoDetections } from "@/shared/demo";
import { formatDate, formatTime } from "@/shared/lib";

import { Processing, formatNumber as formatAnalysisNumber } from "./analysis";
import type {
  Analysis,
  AnalysisViewModel,
  ClassThresholds,
  DetectionSort,
  LayerVisibility,
  ReviewSummary,
  ThresholdSettings,
  ViewDetection,
  ViewTooth,
} from "./types";

/** Ce que lisent les règles de seuil : classe et confiance (en % et exacte). */
type ScoredDetection = Pick<ViewDetection, "label" | "confidence" | "score">;

/** Ce que lisent les règles de relecture : en plus, le statut. */
type ReviewedDetection = ScoredDetection & Pick<ViewDetection, "status">;

/** Ce que lisent le tri et la navigation de la liste. */
type SortableDetection = Pick<ViewDetection, "id" | "fdi" | "confidence" | "status">;

/**
 * Forme commune à l'analyse réelle et à la démonstration, consommée par la
 * visionneuse, la liste et l'odontogramme. Toutes les coordonnées sont en
 * pixels de l'image (`width` × `height`).
 *
 * `{ id, demo, number, ref, date, time, modelVersion, width, height, imageUrl,
 *    closed, teeth: [{ fdi, box, cx, upper }], dets: [{ id, fdi, label,
 *    confidence, status, source, note, was, box }] }`
 */

/** Analyse de démonstration : image simulée et détections de la maquette. */
export function demoViewModel(): AnalysisViewModel {
  const dets: ViewDetection[] = demoDetections.map((d) => ({ ...d, box: panoBoxFor(d.fdi, d.label)! }));
  // La correction de la 17 a légèrement réduit son cadre.
  const d6 = dets.find((d) => d.id === "d6")!;
  d6.box = { ...d6.box, h: d6.box.h * 0.8, y: d6.box.y + d6.box.h * 0.2 };
  const now = new Date();
  return {
    id: null,
    demo: true,
    number: demoAnalysis.number,
    ref: demoAnalysis.patientId,
    date: formatDate(now),
    time: "09:14",
    modelVersion: demoAnalysis.model,
    modelShort: demoAnalysis.modelShort,
    processing: Processing.DONE,
    error: "",
    durationMs: null,
    width: PANO_W,
    height: PANO_H,
    imageUrl: null,
    closed: false,
    closedAt: null,
    closedBy: null,
    conclusion: "",
    api: null, // démonstration : relecture locale, rien n'est envoyé
    teeth: Object.values(PANO_TEETH).map((t) => ({ id: `demo-${t.fdi}`, fdi: t.fdi, box: t.box, cx: t.cx, upper: t.upper, status: "pending", doubtful: false, rank: null, proposalFdi: t.fdi })),
    dets,
    incoherences: [],
    absentTeeth: [],
    thresholds: null,
  };
}

/**
 * Détection (entité) → forme de la vue. `note` : commentaire du verdict
 * courant ; `proposal` : valeurs d'origine (cadre en pixels) ; `was` : type
 * proposé quand le praticien l'a corrigé.
 */
export function toViewDetection(d: Detection): ViewDetection {
  const proposal = d.proposal ? { label: d.proposal.label, fdi: d.proposal.fdi, box: { x: d.proposal.x, y: d.proposal.y, w: d.proposal.width, h: d.proposal.height } } : null;
  return {
    id: d.id,
    fdi: d.fdi,
    label: d.label,
    confidence: d.confidence,
    score: d.score ?? null,
    status: d.status,
    source: d.source,
    note: d.comment ?? "",
    reviewedBy: d.reviewedBy ?? null,
    reviewedAt: d.reviewedAt ?? null,
    history: d.history ?? [],
    proposal,
    was: proposal && d.status === "corrected" && proposal.label !== d.label ? proposal.label : undefined,
    box: { x: d.x, y: d.y, w: d.width, h: d.height },
  };
}

/** Analyse réelle (entité `analysis`) → modèle de la vue. */
export function realViewModel(
  analysis: Analysis,
  { imageUrl, number }: { imageUrl: string | null; number?: number | null },
): AnalysisViewModel {
  const toBox = (d: Detection): Box => ({ x: d.x, y: d.y, w: d.width, h: d.height });
  // Une dent rejetée (fausse détection) ne compte plus ; `proposalFdi` : le
  // numéro proposé, quand le praticien l'a corrigé.
  const teeth: ViewTooth[] = analysis.detections
    .filter((d): d is Detection & { fdi: number } => d.label === DetectionLabel.TOOTH && d.fdi != null && d.status !== "rejected")
    .map((d) => ({
      id: d.id,
      fdi: d.fdi,
      box: toBox(d),
      cx: d.x + d.width / 2,
      upper: d.fdi < 30,
      status: d.status,
      doubtful: Boolean(d.doubtful),
      rank: d.rank ?? null,
      proposalFdi: d.proposal?.fdi ?? d.fdi,
    }));
  const dets = analysis.detections
    .filter((d) => d.label !== DetectionLabel.TOOTH)
    .map(toViewDetection);
  return {
    id: analysis.id,
    demo: false,
    number: number == null ? "—" : formatAnalysisNumber(number),
    ref: analysis.ref,
    date: formatDate(analysis.createdAt),
    time: formatTime(analysis.createdAt),
    modelVersion: analysis.modelVersion,
    // Registre : rejeu d'une autre analyse (comparaison), version demandée.
    originId: analysis.originId ?? null,
    requestedVersion: analysis.requestedVersion ?? null,
    mockInference: analysis.inferenceMode === "mock",
    processing: analysis.processing,
    error: analysis.error,
    durationMs: analysis.durationMs,
    width: analysis.width,
    height: analysis.height,
    imageUrl,
    closed: analysis.closed,
    closedAt: analysis.closedAt,
    closedBy: analysis.closedBy,
    conclusion: analysis.conclusion,
    // Ce dont les appels de relecture ont besoin (identifiant, dimensions de l'image).
    api: { id: analysis.id, width: analysis.width, height: analysis.height },
    teeth,
    dets,
    incoherences: analysis.incoherences ?? [],
    absentTeeth: analysis.absentTeeth ?? [],
    // Seuils d'exploitation par classe (fractions, comme le serveur), ou null : version sans seuils.
    thresholds: analysis.thresholds ?? null,
  };
}

/** Numéro de dent le plus proche du centre d'un cadre tracé. */
export function nearestTooth(teeth: readonly Pick<ViewTooth, "fdi" | "box" | "cx">[], box: Box): number {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  let best: number | null = null;
  let bestDistance = Infinity;
  teeth.forEach((t) => {
    const d = Math.hypot(t.cx - cx, t.box.y + t.box.h / 2 - cy);
    if (d < bestDistance) {
      bestDistance = d;
      best = t.fdi;
    }
  });
  return best ?? 11;
}

export const STATUS_LABEL: Record<string, string> = { pending: "À revoir", validated: "Validée", corrected: "Corrigée", rejected: "Rejetée", added: "Ajoutée par le praticien" };
export const isDashed = (d: Pick<ViewDetection, "source" | "status">): boolean => d.source === "user" || d.status === "corrected";
export const pct = (n: number | null | undefined): string => (n == null ? "—" : `${n} %`);

/**
 * Détection affichée : calque visible et confiance au-dessus du seuil (un
 * ajout du praticien, sans confiance, est toujours affiché). Filtrage local,
 * sans aucun appel au serveur.
 */
export const isVisible = (d: ScoredDetection, ui: ThresholdSettings & { show: LayerVisibility }): boolean => Boolean(ui.show[d.label]) && aboveThreshold(d, ui);

/** Confiance exacte (fraction) : celle du serveur, sinon déduite du pourcentage affiché. */
const scoreOf = (d: ScoredDetection): number | null => d.score ?? (d.confidence == null ? null : d.confidence / 100);

/**
 * PROPOSÉE par le modèle : attend un verdict avant la clôture. Même règle, et
 * même comparaison exacte, que le serveur (`services/revue.proposee`) : sans
 * seuils (version antérieure), toute détection l'est ; sous le seuil de sa
 * classe, une détection reste visible, sans exiger de verdict.
 */
export const isProposed = (d: ScoredDetection, thresholds: ClassThresholds | null | undefined): boolean => {
  const score = scoreOf(d);
  const seuil = thresholds?.[d.label];
  return score == null || !thresholds || seuil == null || score >= seuil - 1e-9;
};

/**
 * Seuil affiché pour une classe (en %) : celui du curseur s'il est réglé
 * (`threshold`), sinon le seuil d'exploitation de la classe, sinon 0.
 */
export const thresholdFor = (label: string, { threshold = null, thresholds = null }: ThresholdSettings = {}): number =>
  threshold ?? (thresholds?.[label] != null ? Math.round(thresholds[label] * 100) : 0);

/**
 * Au-dessus du seuil affiché : celui du curseur s'il est réglé, sinon les
 * seuils du modèle (comparaison exacte) ; un ajout du praticien l'est toujours.
 */
export const aboveThreshold = (d: ScoredDetection, { threshold = null, thresholds = null }: ThresholdSettings = {}): boolean =>
  threshold != null ? d.confidence == null || d.confidence >= threshold : isProposed(d, thresholds);

/** À verdict exigé et encore sans verdict. */
export const awaitsVerdict = (d: ReviewedDetection, thresholds: ClassThresholds | null | undefined): boolean => d.status === "pending" && isProposed(d, thresholds);

/** Retenue au compte rendu : ni rejetée, ni restée sous le seuil sans verdict. */
export const forReport = (d: ReviewedDetection, thresholds: ClassThresholds | null | undefined): boolean => d.status !== "rejected" && (d.status !== "pending" || isProposed(d, thresholds));

/** Identifiant de la détection suivante (`dir` = 1) ou précédente (−1) parmi `list`, en boucle. */
export function stepDetection(list: readonly SortableDetection[], selId: string | null, dir: number, sort: DetectionSort): string | null {
  const order = sortDetections(list, sort);
  if (!order.length) return null;
  const i = order.findIndex((d) => d.id === selId);
  const next = i < 0 ? (dir > 0 ? 0 : order.length - 1) : (i + dir + order.length) % order.length;
  return order[next].id;
}

/** Tri de la liste : par dent, par confiance ou par statut. */
export function sortDetections<T extends SortableDetection>(list: readonly T[], sort: DetectionSort): T[] {
  const a = [...list];
  if (sort === "conf") a.sort((x, y) => (y.confidence ?? 101) - (x.confidence ?? 101));
  else if (sort === "status") {
    const o: Record<string, number> = { pending: 0, corrected: 1, added: 2, validated: 3, rejected: 4 };
    a.sort((x, y) => o[x.status] - o[y.status] || (x.fdi ?? 0) - (y.fdi ?? 0));
  } else a.sort((x, y) => (x.fdi ?? 0) - (y.fdi ?? 0) || (y.confidence ?? 0) - (x.confidence ?? 0));
  return a;
}

/**
 * Décompte pour l'écran de clôture. `pending` : détections PROPOSÉES encore
 * sans verdict (elles bloquent la clôture) ; `optional` : restées sous le seuil
 * de leur classe sans verdict (non exigé, exclues du compte rendu) ;
 * `retained` : celles qui iront au compte rendu.
 */
export function reviewSummary(dets: readonly ReviewedDetection[], thresholds: ClassThresholds | null = null): ReviewSummary {
  const count = (s: string) => dets.filter((d) => d.status === s).length;
  const pending = dets.filter((d) => awaitsVerdict(d, thresholds)).length;
  return {
    total: dets.length,
    pending,
    optional: count("pending") - pending,
    retained: dets.filter((d) => forReport(d, thresholds)).length,
    validated: count("validated"),
    corrected: count("corrected"),
    rejected: count("rejected"),
    added: count("added"),
  };
}
