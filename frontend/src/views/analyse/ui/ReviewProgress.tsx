import { useShallow } from "zustand/react/shallow";

import { useAnalysisWorkspace } from "@/entities/analysis";
import type { ReviewSummary } from "@/entities/analysis";
import { Icon } from "@/shared/ui";
import type { ReviewProgress as Progress } from "@/features/review-detection";

/** Date et heure de clôture, au format court (« 05/12/2026 07:06 »). */
const closedOn = (at: string | null): string =>
  at ? new Date(`${String(at).replace(/Z?$/, "Z")}`).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "";

export interface ReviewProgressProps {
  progress: Progress;
  recap: ReviewSummary;
  closed: boolean;
  canReview: boolean;
  onNext: () => void;
}

/**
 * Tête de l'onglet Relecture : l'avancement (barre, détections revues, à
 * revoir, « Suivante ») ou, une fois l'analyse clôturée, son verrou.
 */
export function ReviewProgress({ progress, recap, closed, canReview, onNext }: ReviewProgressProps) {
  const { closedBy, closedAt } = useAnalysisWorkspace(useShallow((s) => ({ closedBy: s.closure.closedBy, closedAt: s.closure.closedAt })));
  const { total, done, left } = progress;

  if (closed) {
    return (
      <div className="strip is-closed">
        <span className="locked" data-etat="lecture-seule">
          <Icon name="lock" />
          Analyse clôturée — lecture seule
        </span>
        <span className="strip-sub">
          {closedBy ? `par ${closedBy}` : ""}
          {closedAt ? ` le ${closedOn(closedAt)}` : ""}
          {" · "}
          {recap.retained} détection{recap.retained > 1 ? "s" : ""} retenue{recap.retained > 1 ? "s" : ""}
        </span>
      </div>
    );
  }

  return (
    <div className="strip">
      <div className="strip-row">
        <strong>
          <span className="mono">{done}</span> sur <span className="mono">{total}</span> détections revues
        </strong>
        {left ? (
          canReview ? (
            <button type="button" className="vbtn outline strip-next" onClick={onNext} title="Détection suivante à revoir">
              Suivante <Icon name="chevron" />
            </button>
          ) : null
        ) : null}
      </div>
      <span className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Avancement de la relecture">
        <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </span>
      <span className={`strip-sub${left ? " is-left" : " is-done"}`}>{left ? `${left} ${canReview ? "à revoir" : "en attente de relecture"}` : "Tout est relu"}</span>
    </div>
  );
}
