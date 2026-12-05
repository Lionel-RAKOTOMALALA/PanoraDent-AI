import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";

import { Processing, historyNeighbours, readHistorySelection, useAnalysisViewModel, useAnalysisWorkspace } from "@/entities/analysis";
import type { HistorySelection } from "@/entities/analysis";
import { anomalyLabelsFor, setAnomalyLabels } from "@/entities/detection";
import { classesOfVersion, useModelVersions } from "@/entities/model-version";
import { Permission, displayName, useCurrentUser } from "@/entities/session";
import { analysisPath, reportPath } from "@/shared/config";
import { keyBelongsToField } from "@/shared/lib";
import { Badge, Button, Icon, Tabs, TabsList, TabsTrigger } from "@/shared/ui";
import { AnalysisReaders } from "@/features/assign-readers";
import { CloseAnalysisButton, CloseAnalysisModals, useInsertInConclusion } from "@/features/close-analysis";
import { ReviewToast, useReviewSession } from "@/features/review-detection";
import { AppShell } from "@/widgets/app-shell";
import { AnalysisAssistant } from "@/widgets/assistant-pane";
import { DetectionsPane } from "@/widgets/detections-pane";
import { AnalysisOdontogram, ToothPanel } from "@/widgets/odontogram";
import { AnalysisViewer, type AnalysisViewerHandle } from "@/widgets/viewer";

import { AnalysisInfo } from "./AnalysisInfo";
import { ProcessingState } from "./ProcessingState";
import { ReviewProgress } from "./ReviewProgress";

/** Trait sous l'onglet actif du panneau, à la couleur d'accent de la visionneuse. */
const IND = "h-0.5 bg-[var(--color-viewer-accent)]";

/** Onglets du panneau : relecture, schéma dentaire, assistant, informations. */
const PANES = [
  { value: "det", id: "paneDet", label: "Relecture", icon: "layers" },
  { value: "teeth", id: "paneTeeth", label: "Dents", icon: "tooth" },
  { value: "chat", id: "paneChat", label: "Assistant", icon: "message" },
  { value: "info", id: "paneInfo", label: "Infos", icon: "info" },
] as const;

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
 * Poste de lecture : la radiographie à gauche, un panneau à onglets à droite
 * (Relecture, Dents, Assistant, Infos). La page assemble les widgets et les
 * features ; l'état partagé vit dans l'espace de lecture (store
 * `useAnalysisWorkspace`), remis à zéro à chaque analyse. Les volets restent
 * montés d'un onglet à l'autre : la conversation et la liste gardent leur état.
 */
export function AnalysePage() {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const { user, can } = useCurrentUser();
  const canReview = can(Permission.DETECTION_REVIEW);
  const canReport = can(Permission.REPORT_GENERATE);
  const reviewerName = displayName(user) || "le praticien";
  const { vm, loading, error, reload } = useAnalysisViewModel(id, router.isReady);
  const viewerRef = useRef<AnalysisViewerHandle>(null);

  // Une autre analyse, ou la sortie de la page : l'espace de lecture repart de zéro.
  const reset = useAnalysisWorkspace((s) => s.reset);
  useEffect(() => {
    reset();
    return reset;
  }, [id, reset]);
  const { ui, dets, patch } = useAnalysisWorkspace(useShallow((s) => ({ ui: s.ui, dets: s.dets, patch: s.patch })));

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
  const number = vm?.number ?? "…";

  // Une détection choisie (image, fiche d'une dent) s'ouvre dans l'onglet Relecture, sauf pendant une conversation.
  const selectDetection = (detId: string, fromList: boolean) => {
    session.select(detId, fromList);
    if (useAnalysisWorkspace.getState().ui.tab !== "chat") patch({ tab: "det" });
  };

  // Lecteurs de l'analyse : pour qui voit tout le cabinet (un lecteur ne voit pas ses pairs).
  const readers = vm && !vm.demo && can(Permission.ANALYSIS_READ_ALL) ? <AnalysisReaders analysisId={vm.id!} /> /* hors démonstration, l'analyse a un identifiant */ : null;

  const failed = vm?.processing === Processing.FAILED;
  const status = pending ? (
    <Badge tone={failed ? "danger" : "info"} dot>
      {failed ? "Échec de l’analyse" : "Analyse en cours"}
    </Badge>
  ) : (
    <Badge tone={ui.closed ? "success" : "info"} dot>
      {ui.closed ? "Clôturée" : "Relecture"}
    </Badge>
  );

  const headerContent = (
    <div className="ana-head">
      <nav className="ana-crumbs" aria-label="Fil d’Ariane">
        <Link href={backHref} title="Retour à l’historique, avec les mêmes filtres">
          Historique
        </Link>
        <span aria-hidden="true">/</span>
      </nav>
      <h1>
        Analyse n° <span className="mono">{number}</span>
      </h1>
      {status}
      {vm?.demo ? <Badge tone="warning">Démonstration</Badge> : !canReview ? <Badge tone="warning">Lecture seule</Badge> : null}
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
    </div>
  );

  const reportHref = vm?.id ? reportPath(vm.id) : "/compte-rendu";
  const headerActions = pending ? null : (
    <div className="head-actions">
      {canReport || vm?.demo ? (
        <Button size="sm" variant={ui.closed ? "primary" : "secondary"} href={reportHref} aria-label="Générer le compte rendu">
          <Icon name="file" />
          Compte rendu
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
          {vm?.mockInference ? (
            <p className="ws-banner" role="note">
              <Icon name="alert" />
              Mode démonstration du modèle : ces détections sont factices et n&apos;ont aucune valeur diagnostique.
            </p>
          ) : null}
          <div className={`ws-grid${ui.panelClosed ? " panel-closed" : ""}`}>
            <AnalysisViewer
              ref={viewerRef}
              vm={vm}
              canReview={canReview}
              onSelect={(detId) => selectDetection(detId, false)}
              onPickTooth={session.pickTooth}
              onDrawEnd={session.onDrawEnd}
              onEdit={(detId) => {
                if (!session.canEdit) return;
                selectDetection(detId, false);
                session.actions.startCorrect();
              }}
              onCorrectSave={() => void session.actions.saveCorrect(dets.find((d) => d.id === ui.sel)?.note)}
              onCorrectCancel={session.actions.cancelCorrect}
              loading={loading}
              error={error}
              onRetry={reload}
            />

            <aside className="ws-panel" aria-label="Relecture, dents, assistant et informations">
              <Tabs className="ws-ptabs" variant="underline" value={ui.tab} onValueChange={(tab) => patch({ tab })}>
                <TabsList aria-label="Volets du panneau">
                  {PANES.map((p) => (
                    <TabsTrigger key={p.value} value={p.value} indicatorClassName={IND} aria-controls={p.id}>
                      <Icon name={p.icon} />
                      <span className="ws-tab-label">{p.label}</span>
                      {p.value === "det" && session.progress.left ? <span className="count">{session.progress.left}</span> : null}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <div className="ws-tabpane ws-scroll" id="paneDet" role="tabpanel" aria-label="Relecture" data-active={ui.tab === "det" ? "true" : "false"}>
                <ReviewProgress progress={session.progress} recap={session.recap} closed={ui.closed} canReview={canReview} onNext={session.goNext} />
                {vm ? <DetectionsPane vm={vm} actions={session.actions} canReview={canReview} reviewerName={reviewerName} /> : null}
              </div>

              <div className="ws-tabpane ws-scroll" id="paneTeeth" role="tabpanel" aria-label="Dents" data-active={ui.tab === "teeth" ? "true" : "false"}>
                {vm ? <AnalysisOdontogram vm={vm} onPick={session.pickTooth} reload={reload} /> : null}
                <ToothPanel vm={vm} canReview={canReview} onSelectAnomaly={(detId) => selectDetection(detId, true)} reload={reload} />
                {vm && ui.tooth == null ? (
                  <p className="ws-empty">
                    <Icon name="tooth" />
                    Choisissez une dent sur le schéma ou sur l&apos;image pour voir sa fiche.
                  </p>
                ) : null}
              </div>

              <div className="ws-tabpane" id="paneChat" role="tabpanel" aria-label="Assistant" data-active={ui.tab === "chat" ? "true" : "false"}>
                {vm ? (
                  <AnalysisAssistant vm={vm} canAsk={can(Permission.ASSISTANT_USE)} onInsertConclusion={canReview && !ui.closed && !vm.demo ? insertInConclusion : undefined} />
                ) : null}
              </div>

              <div className="ws-tabpane ws-scroll" id="paneInfo" role="tabpanel" aria-label="Infos" data-active={ui.tab === "info" ? "true" : "false"}>
                {vm ? <AnalysisInfo vm={vm} recap={session.recap} readers={readers} canReview={canReview} /> : null}
              </div>
            </aside>
            <button type="button" className="reopen-panel" onClick={() => patch({ panelClosed: false })}>
              Ouvrir le panneau
            </button>
          </div>
        </section>
      )}
    </AppShell>
  );
}
