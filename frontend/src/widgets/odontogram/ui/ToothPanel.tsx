import { useShallow } from "zustand/react/shallow";

import type { AnalysisViewModel } from "@/entities/analysis";
import { useAnalysisWorkspace } from "@/entities/analysis";

import { useToothActions, useToothStates } from "../model/use-teeth";
import { ToothCard } from "./ToothCard";

/**
 * Fiche de la dent filtrée (au-dessus de la liste des détections) : ses
 * anomalies et les gestes de numérotation. Rien sans dent filtrée.
 */
export interface ToothPanelProps {
  vm: AnalysisViewModel | null | undefined;
  canReview: boolean;
  onSelectAnomaly: (detectionId: string) => void;
  reload: () => void;
}

export function ToothPanel({ vm, canReview, onSelectAnomaly, reload }: ToothPanelProps) {
  const states = useToothStates(vm);
  const { tooth, closed, busy, patch } = useAnalysisWorkspace(
    useShallow((s) => ({ tooth: s.ui.tooth, closed: s.ui.closed, busy: s.ui.busy, patch: s.patch })),
  );
  const teeth = useToothActions(vm, reload);
  if (!vm || tooth == null || !states[tooth]) return null;
  return (
    <ToothCard
      s={states[tooth]}
      absentInfo={vm.absentTeeth.find((x) => x.fdi === tooth)}
      canEdit={canReview && !closed && !busy && !vm.demo}
      onRenumber={teeth.renumber}
      onRejectTooth={teeth.rejectTooth}
      onDeclareAbsent={teeth.declareAbsent}
      onWithdrawAbsent={teeth.withdrawAbsent}
      onSelectAnomaly={onSelectAnomaly}
      onClose={() => patch({ tooth: null })}
    />
  );
}
