import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";

import { Processing, historyNeighbours, pct, readHistorySelection, useAnalysisViewModel, useAnalysisWorkspace } from "@/entities/analysis";
import type { HistorySelection } from "@/entities/analysis";
import { anomalyLabelsFor, setAnomalyLabels } from "@/entities/detection";
import { classesOfVersion, useModelVersions } from "@/entities/model-version";
import { Permission, displayName, useCurrentUser } from "@/entities/session";
import { analysisPath, reportPath } from "@/shared/config";
import { keyBelongsToField } from "@/shared/lib";
import { Badge, Button, Icon, Tabs, TabsList, TabsTrigger } from "@/shared/ui";
import { AnalysisReaders } from "@/features/assign-readers";
import { CloseAnalysisButton, CloseAnalysisModals, ReopenAnalysisButton, useInsertInConclusion } from "@/features/close-analysis";
import { ModelReplay } from "@/features/replay-model";
import { ReviewToast, useReviewSession } from "@/features/review-detection";
import { AppShell } from "@/widgets/app-shell";
import { AnalysisAssistant } from "@/widgets/assistant-pane";
import { DetectionsPane } from "@/widgets/detections-pane";
import { AnalysisOdontogram, ToothPanel } from "@/widgets/odontogram";
import { AnalysisViewer, type AnalysisViewerHandle } from "@/widgets/viewer";

import { ProcessingState } from "./ProcessingState";

/** Trait sous l'onglet actif du panneau, à la couleur d'accent de la visionneuse. */
const IND = "h-0.5 bg-[var(--color-viewer-accent)]";

/** Durée de traitement lisible (« 3,2 s »). */
const formatDuration = (ms: number) => `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;

/** Lien vers une analyse voisine de la sélection ; inactif en bout de liste. */
function NavLink({ to, label, keyHint, children }: { to: string | null; label: string; keyHint: string; children: ReactNode }) {
  const title = `${label} de la sélection (${keyHint})`;
  return to ? (
    <Link className="ana-nav-btn" href={analysisPath(to)} aria-label={label} title={title}>
      {children}
    </Link>
  ) : (
    <span className="ana-nav-btn" role="link" aria-disabled="true" aria-label={label} title={title}>
      {children}
    </span>
  );
}

/**
 * Poste de lecture : visionneuse, détections, relecture, assistant. La page
 * assemble les widgets et les features ; l'état partagé vit dans l'espace de
 * lecture (store `useAnalysisWorkspace`), remis à zéro à chaque analyse.
 */
export function AnalysePage() {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const { user, can } = useCurrentUser();
  const canReview = can(Permission.DETECTION_REVIEW);
  const canReport = can(Permission.REPORT_GENERATE);
  const canReopen = can(Permission.ANALYSIS_REOPEN);
  const reviewerName = displayName(user) || "le praticien";
  const { vm, loading, error, reload } = useAnalysisViewModel(id, router.isReady);
  const viewerRef = useRef<AnalysisViewerHandle>(null);

  // Une autre analyse, ou la sortie de la page : l'espace de lecture repart de zéro.
  const reset = useAnalysisWorkspace((s) => s.reset);
  useEffect(() => {
    reset();
    return reset;
  }, [id, reset]);
  const { ui, dets, closure, patch } = useAnalysisWorkspace(
    useShallow((s) => ({ ui: s.ui, dets: s.dets, closure: s.closure, patch: s.patch })),
  );

  // Sélection de l'historique d'où l'on vient : analyses voisines et retour aux mêmes filtres.
  const [selection, setSelection] = useState<HistorySelection | null>(null);
  useEffect(() => setSelection(readHistorySelection()), [id]);
  const nav = historyNeighbours(selection, id);
  const backHref = `/historique${selection?.search ?? ""}`;
  const navRef = useRef(nav);
  navRef.current = nav;
  useEffect(() => {
    // [ et ] : analyse précédente / suivante de la sélection (hors saisie et fenêtre ouverte).
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || keyBelongsToField(e.target, e.key) || useAnalysisWorkspace.getState().ui.modal) return;
      const target = e.key === "[" ? navRef.current?.prev : e.key === "]" ? navRef.current?.next : null;
      if (!target) return;
      e.preventDefault();
      void router.push(analysisPath(target));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  // Libellés, filtres et couches : les classes du modèle qui a fait cette analyse (+ celles déjà présentes),
  // partagées avec la visionneuse, le schéma et les filtres ; toutes les classes en sortant.
  const versions = useModelVersions();
  const labels = useMemo(
    () => anomalyLabelsFor(classesOfVersion(versions, vm?.modelVersion), dets.map((d) => d.label)),
    [versions, vm?.modelVersion, dets],
  );
  useEffect(() => {
    setAnomalyLabels(labels);
    return () => setAnomalyLabels(null);
  }, [labels]);

  const pending = Boolean(vm && !vm.demo && vm.processing !== Processing.DONE);
  const session = useReviewSession({ vm, reviewerName, viewerRef, canReview, pending });
  const insertInConclusion = useInsertInConclusion(vm, reviewerName);
  const { total, done, left } = session.progress;
  const recap = session.recap;
  const number = vm?.number ?? "…";

  // Lecteurs de l'analyse : pour qui voit tout le cabinet (un lecteur ne voit pas ses pairs).
  const readers = vm && !vm.demo && can(Permission.ANALYSIS_READ_ALL) ? <AnalysisReaders analysisId={vm.id!} /> /* hors démonstration, l'analyse a un identifiant */ : null;

  const trace = vm ? (
    <span className="trace">
      Modèle <span className="mono">{vm.modelVersion}</span> · seuil {ui.threshold == null && ui.thresholds ? "par classe (modèle)" : pct(ui.threshold)} · analysée le {vm.date} à {vm.time}
      {vm.durationMs != null ? ` en ${formatDuration(vm.durationMs)}` : ""} · {vm.teeth.length} dents numérotées
      {vm.demo ? " · données fictives" : " · chaque verdict est enregistré avec son auteur"}
    </span>
  ) : null;

  const headerContent = (
    <div className="ana-head">
      <nav className="ana-crumbs" aria-label="Fil d’Ariane">
        <Link href={backHref} title="Retour à l’historique, avec les mêmes filtres">
          Historique
        </Link>
        <span aria-hidden="true">›</span>
      </nav>
      <h1>
        Analyse n° <span className="mono">{number}</span>
      </h1>
      {nav ? (
        <div className="ana-nav" role="group" aria-label="Analyses de la sélection">
          <NavLink to={nav.prev} label="Analyse précédente" keyHint="[">
            <ChevronLeft aria-hidden="true" />
          </NavLink>
          <span className="mono" title={`Analyse ${nav.position} sur ${nav.total} de la sélection de l’historique`}>
            {nav.position}/{nav.total}
          </span>
          <NavLink to={nav.next} label="Analyse suivante" keyHint="]">
            <ChevronRight aria-hidden="true" />
          </NavLink>
        </div>
      ) : null}
      <div className="head-meta">
        <Badge className="mono" title="Référence de l’analyse">
          {vm?.ref ?? "…"}
        </Badge>
        {vm?.date ? <Badge>{vm.date}</Badge> : null}
        {pending ? (
          <Badge tone={vm?.processing === Processing.FAILED ? "danger" : "info"} dot>
            {vm?.processing === Processing.FAILED ? "Échec de l’analyse" : "Analyse en cours"}
          </Badge>
        ) : (
          <Badge tone={ui.closed ? "success" : "info"} dot>
            {ui.closed ? "Clôturée" : "Relecture en cours"}
          </Badge>
        )}
        {!canReview ? (
          <Badge tone="warning">
            <Icon name="eye" />
            Lecture seule
          </Badge>
        ) : null}
        {vm?.demo ? <Badge tone="warning">Démonstration</Badge> : null}
      </div>
    </div>
  );

  const reportHref = vm?.id ? reportPath(vm.id) : "/compte-rendu";
  const headerActions = pending ? null : (
    <div className="head-actions">
      {canReport || vm?.demo ? (
        <Button size="sm" variant={ui.closed ? "primary" : "secondary"} href={reportHref}>
          <Icon name="file" />
          Générer le compte rendu
        </Button>
      ) : null}
      {canReview && !ui.closed ? <CloseAnalysisButton /> : null}
    </div>
  );

  return (
    <AppShell
      page="historique"
      title={`Analyse n° ${number}`}
      permission={Permission.ANALYSIS_READ}
      className="v-analyse"
      rail
      bare
      headerContent={headerContent}
      headerActions={headerActions}
      overlay={
        <>
          <CloseAnalysisModals vm={vm} reviewerName={reviewerName} number={number} onGoNext={session.goNext} />
          <ReviewToast />
        </>
      }
    >
      {pending && vm ? (
        <section className="ws" aria-label="Suivi de l’analyse">
          <ProcessingState vm={vm} canLaunch={can(Permission.ANALYSIS_CREATE)} onDone={reload} />
        </section>
      ) : (
      <section className="ws" aria-label="Espace de lecture">
        <div className="strip">
          {ui.closed ? (
            <>
              <span className="locked" data-etat="lecture-seule">
                <Icon name="lock" />
                Analyse clôturée — lecture seule
              </span>
              <span style={{ color: "var(--color-viewer-muted)" }}>
                {closure.closedBy ? `par ${closure.closedBy}` : ""}
                {closure.closedAt ? ` le ${new Date(`${String(closure.closedAt).replace(/Z?$/, "Z")}`).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}` : ""}
                {" · "}
                {recap.retained} détection{recap.retained > 1 ? "s" : ""} retenue{recap.retained > 1 ? "s" : ""}
              </span>
              {canReopen ? <ReopenAnalysisButton /> : null}
              <ModelReplay vm={vm} canCreate={can(Permission.ANALYSIS_CREATE)} />
              {readers}
              {trace}
            </>
          ) : (
            <>
              <strong style={{ fontWeight: 600 }}>
                <span className="mono">{done}</span> sur <span className="mono">{total}</span> détections revues
              </strong>
              <span className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Avancement de la relecture">
                <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
              </span>
              {left ? (
                <>
                  <span style={{ color: "#FBBF24" }}>
                    {left} {canReview ? "à revoir" : "en attente de relecture"}
                  </span>
                  {canReview ? (
                    <button type="button" className="vbtn outline" onClick={session.goNext}>
                      Suivante à revoir <Icon name="chevron" />
                    </button>
                  ) : null}
                </>
              ) : (
                <span style={{ color: "#4ADE80" }}>Tout est relu</span>
              )}
              <ModelReplay vm={vm} canCreate={can(Permission.ANALYSIS_CREATE)} />
              {readers}
              {trace}
            </>
          )}
        </div>
        {vm?.mockInference ? (
          <div className="strip" style={{ minHeight: 0, color: "#FBBF24" }}>
            <Icon name="alert" />
            Mode démonstration du modèle : ces détections sont factices et n&apos;ont aucune valeur diagnostique.
          </div>
        ) : null}
        <div className={`ws-grid${ui.panelClosed ? " panel-closed" : ""}`}>
          <AnalysisViewer
            ref={viewerRef}
            vm={vm}
            canReview={canReview}
            onSelect={(detId) => session.select(detId, false)}
            onPickTooth={session.pickTooth}
            onDrawEnd={session.onDrawEnd}
            onEdit={(detId) => {
              if (!session.canEdit) return;
              session.select(detId, false);
              session.actions.startCorrect();
            }}
            onCorrectSave={() => void session.actions.saveCorrect(dets.find((d) => d.id === ui.sel)?.note)}
            onCorrectCancel={session.actions.cancelCorrect}
            loading={loading}
            error={error}
            onRetry={reload}
          >
            {vm ? <AnalysisOdontogram vm={vm} onPick={session.pickTooth} reload={reload} /> : null}
          </AnalysisViewer>

          <aside className="ws-panel" aria-label="Détections et assistant">
            {/* Onglets beUI (soulignés, indicateur animé, flèches du clavier) ; les deux volets restent montés :
                la conversation de l'assistant et la liste gardent leur état d'un onglet à l'autre. */}
            <Tabs className="ws-ptabs" variant="underline" value={ui.tab} onValueChange={(tab) => patch({ tab })}>
              <TabsList aria-label="Volets du panneau">
                <TabsTrigger value="det" indicatorClassName={IND} aria-controls="paneDet">
                  <Icon name="layers" />
                  Détections <span className="count">{dets.length}</span>
                </TabsTrigger>
                <TabsTrigger value="chat" indicatorClassName={IND} aria-controls="paneChat">
                  <Icon name="message" />
                  Assistant
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="ws-tabpane" id="paneDet" role="tabpanel" data-active={ui.tab === "det" ? "true" : "false"}>
              <ToothPanel vm={vm} canReview={canReview} onSelectAnomaly={(detId) => session.select(detId, true)} reload={reload} />
              {vm ? <DetectionsPane vm={vm} actions={session.actions} canReview={canReview} reviewerName={reviewerName} /> : null}
            </div>
            <div className="ws-tabpane" id="paneChat" role="tabpanel" data-active={ui.tab === "chat" ? "true" : "false"}>
              {vm ? (
                <AnalysisAssistant
                  vm={vm}
                  canAsk={can(Permission.ASSISTANT_USE)}
                  onInsertConclusion={canReview && !ui.closed && !vm.demo ? insertInConclusion : undefined}
                />
              ) : null}
            </div>
          </aside>
          <button type="button" className="reopen-panel" onClick={() => patch({ panelClosed: false })}>
            Détections et assistant
          </button>
        </div>
      </section>
      )}
    </AppShell>
  );
}
