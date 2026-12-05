import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";

import { pct, useAnalysisWorkspace } from "@/entities/analysis";
import type { AnalysisViewModel, ReviewSummary } from "@/entities/analysis";
import { Permission, useCurrentUser } from "@/entities/session";
import { ReopenAnalysisButton } from "@/features/close-analysis";
import { ModelReplay } from "@/features/replay-model";

/** Durée de traitement lisible (« 3,2 s »). */
const formatDuration = (ms: number) => `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;

/** Date et heure de clôture, au format court. */
const closedOn = (at: string | null): string =>
  at ? new Date(`${String(at).replace(/Z?$/, "Z")}`).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

/** Raccourcis du poste de lecture, rappelés une fois ici plutôt que sur l'image. */
const SHORTCUTS: [string, string, boolean][] = [
  ["V · C · R", "valider, corriger, rejeter la détection choisie", true],
  ["U", "annuler le dernier verdict", true],
  ["J · K", "détection suivante, précédente", false],
  ["[ · ]", "analyse précédente, suivante de l’historique", false],
  ["+ · − · 0", "zoomer, dézoomer, ajuster l’image", false],
  ["H", "masquer ou afficher tous les calques", false],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="info-sec">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export interface AnalysisInfoProps {
  vm: AnalysisViewModel;
  recap: ReviewSummary;
  /** Lecteurs de l'analyse (vue du cabinet), ou rien. */
  readers: ReactNode;
  canReview: boolean;
}

/**
 * Onglet « Infos » : ce qui identifie l'analyse et la trace de son
 * traitement, la clôture, les lecteurs, la relance du modèle et les
 * raccourcis — tout ce qui encombrait l'en-tête et le bandeau.
 */
export function AnalysisInfo({ vm, recap, readers, canReview }: AnalysisInfoProps) {
  const { can } = useCurrentUser();
  const { closed, threshold, thresholds, closure } = useAnalysisWorkspace(
    useShallow((s) => ({ closed: s.ui.closed, threshold: s.ui.threshold, thresholds: s.ui.thresholds, closure: s.closure })),
  );
  const seuil = threshold == null && thresholds ? "par classe (modèle)" : pct(threshold);

  return (
    <div className="info">
      <Section title="Analyse">
        <dl className="info-kv">
          <dt>Référence</dt>
          <dd className="mono">{vm.ref}</dd>
          <dt>Analysée le</dt>
          <dd>
            {vm.date} à {vm.time}
            {vm.durationMs != null ? ` · ${formatDuration(vm.durationMs)}` : ""}
          </dd>
          <dt>Modèle</dt>
          <dd className="mono">{vm.modelVersion}</dd>
          <dt>Seuil</dt>
          <dd>{seuil}</dd>
          <dt>Dents numérotées</dt>
          <dd className="mono">{vm.teeth.length}</dd>
        </dl>
        <p className="trace">
          Modèle <span className="mono">{vm.modelVersion}</span> · seuil {seuil} · analysée le {vm.date} à {vm.time}
          {vm.durationMs != null ? ` en ${formatDuration(vm.durationMs)}` : ""} · {vm.teeth.length} dents numérotées
          {vm.demo ? " · données fictives" : " · chaque verdict est enregistré avec son auteur"}
        </p>
        <div className="info-actions">
          <ModelReplay vm={vm} canCreate={can(Permission.ANALYSIS_CREATE)} />
        </div>
      </Section>

      <Section title="Relecture">
        <dl className="info-kv">
          <dt>État</dt>
          <dd>{closed ? "Clôturée" : "En cours"}</dd>
          {closed ? (
            <>
              <dt>Clôturée</dt>
              <dd>
                le {closedOn(closure.closedAt)}
                {closure.closedBy ? ` par ${closure.closedBy}` : ""}
              </dd>
            </>
          ) : null}
          <dt>Retenues</dt>
          <dd className="mono">{recap.retained}</dd>
          <dt>Rejetées</dt>
          <dd className="mono">{recap.rejected}</dd>
          <dt>Ajoutées</dt>
          <dd className="mono">{recap.added}</dd>
        </dl>
        {closed && can(Permission.ANALYSIS_REOPEN) ? (
          <div className="info-actions">
            <ReopenAnalysisButton />
          </div>
        ) : null}
      </Section>

      {readers ? (
        <Section title="Lecteurs">
          <p className="info-note">Praticiens qui peuvent ouvrir cette analyse, en plus de son auteur.</p>
          <div className="info-actions">{readers}</div>
        </Section>
      ) : null}

      <Section title="Raccourcis clavier">
        <dl className="info-keys">
          {SHORTCUTS.filter(([, , review]) => canReview || !review).map(([keys, what]) => (
            <div key={keys}>
              <dt>
                <kbd>{keys}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
