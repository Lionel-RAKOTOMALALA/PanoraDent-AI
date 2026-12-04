import { useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { reviewSummary, useAnalysisWorkspace } from "@/entities/analysis";
import { Button, Modal } from "@/shared/ui";

import type { ClosureTarget } from "../model/closure-api";
import { useClosure } from "../model/use-closure";
import { ClosureModal } from "./ClosureModal";

/**
 * Fenêtres de clôture et de réouverture de l'analyse ouverte. Elles s'ouvrent
 * depuis l'espace de lecture (`ui.modal`) ; `onGoNext` mène à la prochaine
 * détection à revoir quand la clôture est encore bloquée.
 */
export interface CloseAnalysisModalsProps {
  vm: ClosureTarget | null;
  reviewerName?: string;
  /** Numéro affiché de l'analyse. */
  number: string;
  onGoNext: () => void;
}

export function CloseAnalysisModals({ vm, reviewerName, number, onGoNext }: CloseAnalysisModalsProps) {
  const closure = useClosure(vm, reviewerName);
  const { dets, ui, conclusion, patch, setClosure, run, showToast } = useAnalysisWorkspace(
    useShallow((s) => ({
      dets: s.dets,
      ui: s.ui,
      conclusion: s.closure.conclusion,
      patch: s.patch,
      setClosure: s.setClosure,
      run: s.run,
      showToast: s.showToast,
    })),
  );
  const [reopenWhy, setReopenWhy] = useState("");
  const close = () => patch({ modal: null });

  return (
    <>
      <ClosureModal
        open={ui.modal === "close"}
        number={number}
        summary={reviewSummary(dets, ui.thresholds)}
        conclusion={conclusion}
        onConclusionChange={(text) => setClosure({ conclusion: text })}
        onConclusionBlur={() => closure.saveConclusion(conclusion).catch(() => {})}
        onCancel={close}
        onGoNext={() => {
          close();
          onGoNext();
        }}
        onConfirm={() =>
          run(async () => {
            const next = await closure.close(conclusion);
            setClosure(next);
            patch({ closed: true, mode: null, draft: null, modal: null });
            showToast("Analyse clôturée : elle est désormais en lecture seule.");
          })
        }
        busy={ui.busy}
      />
      <Modal open={ui.modal === "reopen"} onClose={close} labelledBy="reopenTitle">
        <h2 id="reopenTitle">Rouvrir l&apos;analyse n° {number} ?</h2>
        <p className="muted" style={{ fontSize: "var(--text-sm)" }}>
          Les détections redeviennent modifiables ; les verdicts déjà posés sont conservés. Le compte rendu déjà généré devra être régénéré.
        </p>
        <div className="field">
          <label className="label" htmlFor="reopenWhy">
            Motif de la réouverture (obligatoire)
          </label>
          <textarea className="textarea" id="reopenWhy" placeholder="Ex. : compléter la relecture de la dent 24" value={reopenWhy} onChange={(e) => setReopenWhy(e.target.value)} />
          <span className="hint">Le motif est inscrit au journal d&apos;audit.</span>
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Annuler
          </Button>
          <Button
            disabled={reopenWhy.trim().length < 5 || ui.busy}
            onClick={() =>
              run(async () => {
                const next = await closure.reopen(reopenWhy.trim());
                setClosure(next);
                patch({ closed: false, modal: null });
                setReopenWhy("");
                showToast("Analyse rouverte. Motif inscrit au journal d'audit.");
              })
            }
          >
            Rouvrir l&apos;analyse
          </Button>
        </div>
      </Modal>
    </>
  );
}
