import { ANALYSIS_STATUS, AnalysisStatus, formatAnalysisNumber } from "@/entities/analysis";
import type { HistoryItem } from "@/entities/analysis";
import { DETECTION_TYPES, TypeChip } from "@/entities/detection";
import { analysisPath, reportPath } from "@/shared/config";
import { formatDate } from "@/shared/lib";
import { Badge, Button, Drawer, Icon, IdChip, NumChip, WhoChip } from "@/shared/ui";

export interface HistoryPreviewProps {
  /** Analyse affichée (gardée pendant la fermeture, pour l'animation de sortie). */
  analysis: HistoryItem | null;
  open: boolean;
  onClose: () => void;
  meId: string | undefined;
  readOnly: boolean;
  seesAll: boolean;
  canRelaunch: boolean;
  canDelete: boolean;
  onTimeline: (analysis: HistoryItem) => void;
  onRelaunch: (analysis: HistoryItem) => void;
  onDelete: (analysis: HistoryItem) => void;
}

/**
 * Aperçu d'une analyse de l'historique (beUI Drawer), sans quitter la liste :
 * état, dates, anomalies retenues, déposant et lecteurs, puis les actions.
 */
export function HistoryPreview({ analysis: a, open, onClose, meId, readOnly, seesAll, canRelaunch, canDelete, onTimeline, onRelaunch, onDelete }: HistoryPreviewProps) {
  const S = a ? ANALYSIS_STATUS[a.status] : null;
  const n = a ? formatAnalysisNumber(a.number) : "";
  const closed = a?.status === AnalysisStatus.CLOSED;
  const failed = a?.status === AnalysisStatus.FAILED;
  const notReady = failed || a?.status === AnalysisStatus.QUEUED || a?.status === AnalysisStatus.RUNNING;
  return (
    <Drawer
      open={open && Boolean(a)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      side="right"
      ariaLabelledBy="apercu-t"
      className="hist-drawer w-[min(460px,100vw)] max-w-full overflow-y-auto overscroll-contain bg-[var(--color-surface)]"
      backdropClassName="bg-[var(--modal-scrim)]"
    >
      {a && S ? (
        <div className="hist-drawer-body" data-testid="apercu-analyse">
          <header className="hist-drawer-head">
            <p className="hist-eyebrow">Aperçu de l’analyse</p>
            <h2 id="apercu-t">
              Analyse n° <span className="mono">{n}</span>
            </h2>
            <div className="hist-preview-badges">
              <IdChip>{a.ref}</IdChip>
              <Badge tone={S.tone} dot>
                {S.label}
              </Badge>
            </div>
          </header>

          <div className="hist-preview-count">
            <span className="mono">{notReady ? "—" : a.retainedCount}</span>
            <span>
              anomalie{a.retainedCount > 1 ? "s" : ""} retenue{a.retainedCount > 1 ? "s" : ""}
              {notReady ? null : (
                <small>
                  {" "}
                  sur {a.detectionCount} détection{a.detectionCount > 1 ? "s" : ""} du modèle
                </small>
              )}
            </span>
          </div>
          {a.labels.length ? (
            <ul className="hist-preview-types" aria-label="Types d’anomalie retenus">
              {a.labels.map((t) => (
                <li key={t}>
                  <TypeChip label={t} />
                  {DETECTION_TYPES[t]?.label ?? t}
                </li>
              ))}
            </ul>
          ) : null}

          <dl className="hist-preview-facts">
            <div>
              <dt>Importée le</dt>
              <dd>{formatDate(a.createdAt)}</dd>
            </div>
            <div>
              <dt>Examen du</dt>
              <dd>{a.examDate ? formatDate(a.examDate) : "—"}</dd>
            </div>
            <div>
              <dt>N° chronologique</dt>
              <dd>
                <NumChip>{n}</NumChip>
              </dd>
            </div>
            <div>
              <dt>Compte rendu</dt>
              <dd>{a.hasReport ? "Téléchargé" : closed ? "Pas encore téléchargé" : "Après la clôture"}</dd>
            </div>
            <div className="hist-span">
              <dt>Déposée par</dt>
              <dd>
                <WhoChip name={a.depositorId && a.depositorId === meId ? `${a.depositorName ?? ""} (vous)`.trim() : a.depositorName} />
              </dd>
            </div>
            {seesAll ? (
              <div className="hist-span">
                <dt>Confiée à</dt>
                <dd>{a.readers.length ? a.readers.join(", ") : "Personne"}</dd>
              </div>
            ) : null}
            <div className="hist-span">
              <dt>Modèle</dt>
              <dd className="mono">{a.modelVersion}</dd>
            </div>
          </dl>

          <footer className="hist-preview-actions">
            <Button href={analysisPath(a.id)}>
              <Icon name="eye" />
              {readOnly ? "Consulter l’analyse" : "Ouvrir l’analyse"}
            </Button>
            {closed ? (
              <Button variant="secondary" href={reportPath(a.id)}>
                <Icon name="file" />
                Compte rendu
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => onTimeline(a)}>
              <Icon name="history" />
              Historique
            </Button>
            {failed && canRelaunch ? (
              <Button variant="secondary" onClick={() => onRelaunch(a)}>
                <Icon name="refresh" />
                Relancer
              </Button>
            ) : null}
            {canDelete ? (
              <Button variant="ghost" className="hist-danger" onClick={() => onDelete(a)}>
                <Icon name="trash" />
                Supprimer
              </Button>
            ) : null}
          </footer>
        </div>
      ) : null}
    </Drawer>
  );
}
