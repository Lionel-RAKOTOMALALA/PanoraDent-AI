import { useEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";

import {
  aboveThreshold,
  awaitsVerdict,
  isProposed,
  isVisible,
  nearestTooth,
  reviewSummary,
  sortDetections,
  stepDetection,
  useAnalysisWorkspace,
} from "@/entities/analysis";
import type { AnalysisViewModel, DetectionSort, ReviewSummary, ViewDetection, WorkspaceState, WorkspaceUi } from "@/entities/analysis";
import { Verdict, detectionType } from "@/entities/detection";
import type { Box } from "@/entities/detection";
import { keyBelongsToField, keyBelongsToTextEntry } from "@/shared/lib";

import { makeReview, readResume, verdictOfStatus, writeResume } from "./review-api";
import type { NewReviewDetection, VerdictOptions } from "./review-api";

/** Ce que la session attend de la visionneuse (référence impérative). */
export interface ViewerHandle {
  centerOn(box: Box): void;
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
}

export interface ReviewSessionOptions {
  vm: AnalysisViewModel | null;
  reviewerName?: string;
  viewerRef: { readonly current: ViewerHandle | null };
  canReview: boolean;
  pending: boolean;
}

/** Gestes de relecture offerts à la liste, à la visionneuse et au schéma. */
export interface ReviewActions {
  select: (detId: string | null) => void;
  hover: (detId: string | null) => void;
  setThreshold: (threshold: number | null) => void;
  setSort: (sort: DetectionSort) => void;
  setOnlyPending: (onlyPending: boolean) => void;
  setTooth: (tooth: number | null) => void;
  setFilters: (filters: { type?: string | null; quadrant?: number | null }) => void;
  setAutoNext: (autoNext: boolean) => void;
  validate: (comment?: string) => Promise<boolean>;
  reject: (comment?: string) => Promise<boolean>;
  saveNote: (comment?: string) => Promise<boolean>;
  undo: () => Promise<boolean>;
  startCorrect: () => void;
  /** Type ou dent changés pendant la correction : appliqués tout de suite au cadre (aperçu), rétablis si on annule. */
  editCorrection: (values: { label?: string; fdi?: number | null }) => void;
  cancelCorrect: () => void;
  /** Enregistre la correction en cours : cadre, type et dent tels qu'affichés. */
  saveCorrect: (comment?: string) => Promise<void>;
  askAbout: (d: Pick<ViewDetection, "fdi">) => void;
  startDraw: () => void;
  cancelDraw: () => void;
  saveNew: (values: Omit<NewReviewDetection, "box">) => Promise<boolean>;
}

export interface ReviewProgress {
  total: number;
  done: number;
  left: number;
}

export interface ReviewSession {
  actions: ReviewActions;
  select: (detId: string | null, fromList?: boolean) => void;
  pickTooth: (fdi: number) => void;
  onDrawEnd: () => void;
  goNext: () => void;
  canEdit: boolean;
  progress: ReviewProgress;
  recap: ReviewSummary;
}

/** Valeurs d'origine d'une détection pendant sa correction. */
type CorrectionBackup = Pick<ViewDetection, "box" | "label" | "fdi">;

const espace = (): WorkspaceState => useAnalysisWorkspace.getState();
const courante = (): ViewDetection | undefined => {
  const { dets, ui } = espace();
  return dets.find((d) => d.id === ui.sel);
};
/** Détection sélectionnée, pour les gestes que l'interface n'offre qu'avec une sélection. */
const selection = (): ViewDetection => courante() as ViewDetection;

/**
 * Session de relecture d'une analyse : verdicts, correction et ajout de cadres,
 * annulation, passage à la suivante, reprise là où l'on s'était arrêté et
 * raccourcis clavier. L'état vit dans l'espace de lecture (store) ; ce hook
 * en tire les gestes, appelés par la visionneuse, la liste et le schéma.
 *
 * `viewerRef` : visionneuse (centrage, zoom) ; `pending` : analyse encore en
 * traitement (aucun raccourci).
 */
export function useReviewSession({ vm, reviewerName, viewerRef, canReview, pending }: ReviewSessionOptions): ReviewSession {
  const review = useMemo(() => makeReview(vm, reviewerName), [vm, reviewerName]);
  const { dets, ui } = useAnalysisWorkspace(useShallow((s) => ({ dets: s.dets, ui: s.ui })));
  // Cadre d'origine pendant une correction (rétabli si on l'abandonne).
  const backup = useRef<CorrectionBackup | null>(null);

  // Ouverture d'une analyse : ses détections, sa clôture, et la reprise d'une
  // relecture interrompue (la détection où l'on s'était arrêté).
  useEffect(() => {
    if (!vm) return;
    const { setDets, setClosure, setUi } = espace();
    setDets(vm.dets);
    setClosure({ closedAt: vm.closedAt, closedBy: vm.closedBy, conclusion: vm.conclusion ?? "" });
    const saved = readResume(vm.id);
    const firstPending = sortDetections(vm.dets.filter((d) => awaitsVerdict(d, vm.thresholds)), "tooth")[0];
    const sel = vm.demo ? "d2" : vm.dets.some((d) => d.id === saved) ? saved : firstPending?.id ?? vm.dets[0]?.id ?? null;
    setUi((u) => ({ ...u, closed: vm.closed, sel }));
  }, [vm]);

  // Seuils d'exploitation de l'analyse : à l'ouverture, le seuil affiché est
  // celui de chaque classe (curseur libre, `threshold` à null) ; une version
  // sans seuils garde l'ancien seuil d'affichage de 50 %. Une seule fois par
  // analyse : un rechargement après un verdict ne remet pas le curseur.
  useEffect(() => {
    if (vm) espace().setUi((u) => ({ ...u, thresholds: vm.thresholds ?? null, threshold: vm.thresholds ? null : 50 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vm?.id]);

  useEffect(() => writeResume(vm?.id, ui.sel), [vm?.id, ui.sel]);

  const restoreBackup = () => {
    const current = courante();
    if (current && backup.current) espace().updateDet(current.id, backup.current);
    backup.current = null;
  };

  /** Sélectionne une détection ; depuis la liste ou le clavier, la visionneuse la centre. */
  const select = (detId: string | null, fromList?: boolean): void => {
    const { ui: u, dets: list, patch } = espace();
    if (u.mode === "correct") restoreBackup();
    patch({ sel: detId, tooth: null, mode: null, hint: "" });
    const d = list.find((x) => x.id === detId);
    if (d && fromList) viewerRef.current?.centerOn(d.box);
  };

  const goNextPending = (list: ViewDetection[]): void => {
    const { ui: u, patch } = espace();
    if (!u.autoNext) return;
    const order = sortDetections(list.filter((x) => awaitsVerdict(x, u.thresholds) && aboveThreshold(x, u)), u.sort);
    if (order.length) patch({ sel: order[0].id });
  };

  /** Verdict sur une détection, puis (au choix) passage à la suivante à revoir. */
  function decide(d: ViewDetection | undefined, verdict: Verdict, opts: VerdictOptions, { quiet = false }: { quiet?: boolean } = {}): Promise<boolean> {
    if (!d) return Promise.resolve(false);
    return espace().run(async () => {
      const next = await review.verdict(d, verdict, opts);
      const list = espace().dets.map((x) => (x.id === next.id ? next : x));
      espace().setDets(list);
      const what = `dent ${next.fdi ?? "?"}, ${detectionType(next.label).label.toLowerCase()}`;
      const text = quiet ? "Commentaire enregistré." : { valider: `Détection validée : ${what}.`, corriger: `Correction enregistrée : ${what}.`, rejeter: `Détection rejetée : ${what}.` }[verdict];
      espace().showToast(text, quiet ? undefined : () => undoLast(next));
      if (!quiet) goNextPending(list);
    });
  }

  /** Annule le dernier verdict d'une détection (un ajout annulé est retiré). */
  function undoLast(d: ViewDetection): Promise<boolean> {
    return espace().run(async () => {
      const next = await review.undo(d);
      const { setDets, patch, showToast } = espace();
      if (next) {
        setDets((list) => list.map((x) => (x.id === next.id ? next : x)));
        patch({ sel: next.id });
        showToast("Verdict annulé.");
      } else {
        setDets((list) => list.filter((x) => x.id !== d.id));
        patch({ sel: null });
        showToast("Détection ajoutée retirée.");
      }
    });
  }

  const patch = (p: Partial<WorkspaceUi>): void => espace().patch(p);

  const actions: ReviewActions = {
    select: (detId) => select(detId, true),
    hover: (detId) => patch({ hover: detId }),
    setThreshold: (threshold) => patch({ threshold }),
    setSort: (sort) => patch({ sort }),
    setOnlyPending: (onlyPending) => patch({ onlyPending }),
    setTooth: (tooth) => patch({ tooth }),
    // Un filtre par quadrant ou par type remplace celui de la dent.
    setFilters: ({ type = null, quadrant = null }) => patch({ type, quadrant, tooth: null }),
    setAutoNext: (autoNext) => patch({ autoNext }),
    validate: (comment) => decide(courante(), Verdict.VALIDATE, { comment }),
    reject: (comment) => decide(courante(), Verdict.REJECT, { comment }),
    saveNote: (comment) => {
      const current = selection();
      return decide(current, verdictOfStatus(current.status), { comment }, { quiet: true });
    },
    undo: () => undoLast(selection()),
    startCorrect: () => {
      const current = selection();
      if (!current || espace().ui.mode === "correct") return;
      backup.current = { box: { ...current.box }, label: current.label, fdi: current.fdi };
      patch({ mode: "correct", hint: "" });
      viewerRef.current?.centerOn(current.box);
    },
    editCorrection: (values) => {
      const current = selection();
      if (current && espace().ui.mode === "correct") espace().updateDet(current.id, values);
    },
    cancelCorrect: () => {
      restoreBackup();
      patch({ mode: null, hint: "" });
    },
    saveCorrect: async (comment) => {
      const current = selection();
      if (!current || espace().ui.mode !== "correct") return;
      const original = backup.current ?? { box: current.box, label: current.label, fdi: current.fdi };
      const b = current.box;
      const o = original.box;
      if (current.label === original.label && current.fdi === original.fdi && b.x === o.x && b.y === o.y && b.w === o.w && b.h === o.h) {
        // Rien de changé : on quitte la correction sans verdict.
        backup.current = null;
        patch({ mode: null, hint: "" });
        espace().showToast("Aucune modification : rien n'a été enregistré.");
        return;
      }
      // Le verdict compare aux valeurs d'origine : l'aperçu a déjà modifié la détection affichée.
      const ok = await decide({ ...current, ...original }, Verdict.CORRECT, { comment, label: current.label, fdi: current.fdi, box: current.box, originalBox: original.box });
      if (ok) {
        backup.current = null;
        patch({ mode: null, hint: "" });
      }
    },
    askAbout: (d) => patch({ tab: "chat", question: `Pourquoi la dent ${d.fdi} est-elle signalée ?` }),
    startDraw: () => {
      if (espace().ui.closed) return;
      patch({ mode: "draw", sel: null, draft: null, hint: "Tracez un cadre sur l'image (glisser), puis choisissez le type" });
    },
    cancelDraw: () => patch({ mode: null, draft: null }),
    saveNew: ({ label, fdi, note }) =>
      espace().run(async () => {
        // L'enregistrement suit un tracé (mode « drawn ») : le cadre existe.
        const d = await review.add({ label, fdi, box: espace().ui.draft as Box, note });
        espace().setDets((list) => [...list, d]);
        patch({ mode: null, draft: null, sel: d.id });
        espace().showToast(`Détection ajoutée sur la dent ${fdi}.`, () => undoLast(d));
      }),
  };

  /** Fin d'un tracé : un cadre trop petit est abandonné. */
  const onDrawEnd = (): void => {
    const { draft } = espace().ui;
    const minSize = 10 * ((vm?.width ?? 1200) / 1200);
    if (draft && draft.w > minSize && draft.h > minSize) patch({ mode: "drawn", hint: "", nearTooth: nearestTooth(vm!.teeth, draft) });
    else patch({ draft: null });
  };

  /** Clic sur une dent (schéma ou image) : filtre sur elle, sa première anomalie sélectionnée. */
  const pickTooth = (fdi: number): void => {
    const { ui: u, dets: list } = espace();
    const tooth = u.tooth === fdi ? null : fdi;
    const first = sortDetections(list.filter((d) => d.fdi === fdi), u.sort)[0];
    // Depuis l'onglet Dents, on y reste (fiche de la dent) ; ailleurs, la liste filtrée s'ouvre.
    patch({ tooth, quadrant: null, sel: first ? first.id : null, mode: null, tab: u.tab === "teeth" ? "teeth" : "det" });
    const t = vm!.teeth.find((x) => x.fdi === fdi);
    if (t) viewerRef.current?.centerOn(t.box);
  };

  /** Détection suivante (+1) ou précédente (−1) parmi celles affichées, dans l'ordre de la liste. */
  const step = (dir: number): void => {
    const { ui: u, dets: list } = espace();
    const next = stepDetection(list.filter((d) => isVisible(d, u)), u.sel, dir, u.sort);
    if (next) select(next, true);
  };

  /** Première détection encore à revoir ; masquée par le curseur, on revient aux seuils du modèle. */
  const goNext = (): void => {
    const { ui: u, dets: list } = espace();
    const order = sortDetections(list.filter((x) => awaitsVerdict(x, u.thresholds)), u.sort);
    if (!order.length) return;
    if (!aboveThreshold(order[0], u)) patch({ threshold: u.thresholds ? null : Math.max(0, (order[0].confidence as number) - 1) });
    select(order[0].id, true);
  };

  const canEdit = canReview && !ui.closed && !ui.busy;

  // Raccourcis clavier de la visionneuse (sauf pendant une saisie ou une fenêtre ouverte).
  const keyRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  keyRef.current = (e) => {
    const { ui: u } = espace();
    if (!vm || pending || u.modal || e.ctrlKey || e.metaKey || e.altKey) return;
    if (u.mode === "correct") {
      // Correction en cours : Entrée enregistre, Échap annule (sauf dans une zone de texte).
      if (u.busy || keyBelongsToTextEntry(e.target)) return;
      // Entrée sur un bouton garde son effet (Annuler ou Enregistrer au clavier).
      if (e.key === "Enter" && !(e.target as Partial<Element> | null)?.closest?.("button")) void actions.saveCorrect(courante()?.note);
      else if (e.key === "Escape") actions.cancelCorrect();
      else return;
      e.preventDefault();
      return;
    }
    if (keyBelongsToField(e.target, e.key) || u.mode === "draw" || u.mode === "drawn") return;
    const current = courante();
    const k = e.key;
    if (k === "j" || k === "J" || k === "ArrowDown" || k === "ArrowRight") step(1);
    else if (k === "k" || k === "K" || k === "ArrowUp" || k === "ArrowLeft") step(-1);
    else if (k === "+" || k === "=") viewerRef.current?.zoomIn();
    else if (k === "-" || k === "_") viewerRef.current?.zoomOut();
    else if (k === "0") viewerRef.current?.fit();
    else if (k === "h" || k === "H") espace().toggleAllLayers();
    else if (canEdit && current && (k === "v" || k === "V")) actions.validate(current.note);
    else if (canEdit && current && (k === "r" || k === "R")) actions.reject(current.note);
    else if (canEdit && current && (k === "c" || k === "C")) actions.startCorrect();
    else if (canEdit && current && current.status !== "pending" && (k === "u" || k === "U")) actions.undo();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current?.(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Avancement : détections proposées (verdict exigé), plus celles sous le
  // seuil qui ont reçu un verdict — même décompte que le serveur.
  const total = dets.filter((d) => isProposed(d, ui.thresholds) || d.status !== "pending").length;
  const done = dets.filter((d) => d.status !== "pending").length;

  return {
    actions,
    select,
    pickTooth,
    onDrawEnd,
    goNext,
    canEdit,
    progress: { total, done, left: total - done },
    recap: reviewSummary(dets, ui.thresholds),
  };
}
