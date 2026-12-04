import { addDetection, postVerdict, toViewDetection, undoVerdict } from "@/entities/analysis";
import type { AnalysisRef, AnalysisViewModel, VerdictChanges, ViewDetection } from "@/entities/analysis";
import { Verdict } from "@/entities/detection";
import type { Box, DetectionVerdict } from "@/entities/detection";

/** Options d'un verdict : commentaire, et valeurs corrigées (cadre en pixels). */
export interface VerdictOptions {
  comment?: string;
  label?: string | null;
  fdi?: number | null;
  box?: Box | null;
  /** Cadre avant correction : un cadre inchangé n'est pas envoyé. */
  originalBox?: Box | null;
}

/** Détection tracée par le praticien (cadre en pixels). */
export interface NewReviewDetection {
  label: string;
  fdi: number | null;
  box: Box;
  note: string;
}

/** Gestes de relecture, envoyés au serveur ou tenus en mémoire (démonstration). */
export interface Review {
  verdict(d: ViewDetection, verdict: Verdict, opts?: VerdictOptions): Promise<ViewDetection>;
  /** Renvoie la détection rétablie, ou `null` si c'était un ajout (retiré). */
  undo(d: ViewDetection): Promise<ViewDetection | null>;
  add(input: NewReviewDetection): Promise<ViewDetection>;
}

/**
 * Entrée d'historique de la démonstration : sans classe ni numéro, mais avec
 * la détection d'avant le verdict (pour l'annuler).
 */
type LocalVerdict = Omit<DetectionVerdict, "label" | "fdi" | "author"> &
  Partial<Pick<DetectionVerdict, "label" | "fdi">> & { author?: string | null; previous?: ViewDetection };

const STATUS_OF_VERDICT: Record<Verdict, string> = { [Verdict.VALIDATE]: "validated", [Verdict.CORRECT]: "corrected", [Verdict.REJECT]: "rejected" };

/** Verdict à reposer pour changer le seul commentaire d'une détection déjà revue. */
export function verdictOfStatus(status: string): Verdict {
  if (status === "corrected") return Verdict.CORRECT;
  if (status === "rejected") return Verdict.REJECT;
  return Verdict.VALIDATE; // validée, ou ajoutée par le praticien
}

const BOX_KEYS = ["x", "y", "w", "h"] as const;
const sameBox = (a: Box | null | undefined, b: Box | null | undefined): boolean =>
  Boolean(a && b) && BOX_KEYS.every((k) => Math.abs((a as Box)[k] - (b as Box)[k]) < 0.5);

/**
 * Relecture d'une vraie analyse : chaque geste part au serveur, qui renvoie
 * la détection à jour (valeurs retenues, proposition, historique).
 */
function serverReview(api: AnalysisRef): Review {
  return {
    async verdict(d, verdict, { comment, label, fdi, box, originalBox } = {}) {
      const opts: VerdictChanges = { comment };
      if (verdict === Verdict.CORRECT) {
        if (label != null && label !== d.label) opts.label = label;
        if (fdi !== undefined && fdi !== d.fdi) opts.fdi = fdi;
        if (box && !sameBox(box, originalBox)) opts.box = box;
      }
      return toViewDetection(await postVerdict(api, d.id, verdict, opts));
    },
    async undo(d) {
      const next = await undoVerdict(api, d.id);
      return next ? toViewDetection(next) : null;
    },
    async add({ label, fdi, box, note }) {
      return toViewDetection(await addDetection(api, { label, fdi, box, comment: note }));
    },
  };
}

/** Démonstration : mêmes gestes, rien n'est envoyé (historique tenu en mémoire). */
function localReview(reviewerName?: string): Review {
  const now = () => new Date().toISOString();
  const push = (d: ViewDetection, action: string, change: Partial<ViewDetection>): ViewDetection => {
    const history: LocalVerdict[] = [...(d.history ?? []), { action, comment: change.note ?? d.note ?? "", author: reviewerName, at: now(), cancelledAt: null, previous: d }];
    // L'historique de démonstration n'a ni classe ni numéro : il reste lisible comme celui du serveur.
    return { ...d, ...change, history: history as DetectionVerdict[], reviewedBy: reviewerName, reviewedAt: now() };
  };
  return {
    async verdict(d, verdict, { comment, label, fdi, box } = {}) {
      const change: Partial<ViewDetection> = { status: d.source === "user" && verdict === Verdict.VALIDATE ? "added" : STATUS_OF_VERDICT[verdict], note: comment ?? d.note };
      if (verdict === Verdict.CORRECT) {
        if (label != null) change.label = label;
        if (fdi !== undefined) change.fdi = fdi;
        if (box) change.box = box;
        if (change.label && change.label !== (d.proposal?.label ?? d.label) && d.source === "ai") change.was = d.proposal?.label ?? d.label;
      }
      return push({ ...d, proposal: d.proposal ?? { label: d.label, fdi: d.fdi, box: d.box } }, verdict, change);
    },
    async undo(d) {
      const past: LocalVerdict[] = d.history ?? [];
      const last = [...past].reverse().find((h) => !h.cancelledAt);
      if (!last) throw new Error("Aucun verdict à annuler sur cette détection.");
      if (last.action === "ajouter") return null;
      // Tout verdict de démonstration (sauf un ajout) garde la détection d'avant.
      const history: LocalVerdict[] = past.map((h) => (h === last ? { ...h, cancelledAt: now() } : h));
      return { ...(last.previous as ViewDetection), history: history as DetectionVerdict[] };
    },
    async add({ label, fdi, box, note }) {
      const d: ViewDetection & { note: string } = { id: `u${Date.now()}`, fdi, label, confidence: null, status: "added", source: "user", note: note.trim(), box: { ...box }, history: [] };
      const history: LocalVerdict[] = [{ action: "ajouter", comment: d.note, author: reviewerName, at: now(), cancelledAt: null }];
      return { ...d, history: history as DetectionVerdict[], reviewedBy: reviewerName, reviewedAt: now() };
    },
  };
}

export function makeReview(vm: Pick<AnalysisViewModel, "api"> | null | undefined, reviewerName?: string): Review {
  return vm?.api ? serverReview(vm.api) : localReview(reviewerName);
}

/** Clé de reprise de la relecture (détection sélectionnée), par analyse. */
export const resumeKey = (id: string): string => `panoradent:relecture:${id}`;

export function readResume(id: string | null | undefined): string | null {
  try {
    return id ? window.localStorage.getItem(resumeKey(id)) : null;
  } catch {
    return null;
  }
}

export function writeResume(id: string | null | undefined, detId: string | null | undefined): void {
  try {
    if (id && detId) window.localStorage.setItem(resumeKey(id), detId);
  } catch {
    /* stockage indisponible : la reprise retombe sur la première détection à revoir */
  }
}
