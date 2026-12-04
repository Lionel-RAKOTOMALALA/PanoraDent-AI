import type { AnalysisViewModel } from "@/entities/analysis";
import { useAnalysisWorkspace, useCurrentDetection } from "@/entities/analysis";
import { useAnomalyLabels } from "@/entities/detection";
import { downloadBlob } from "@/shared/lib";

import { POSITIONS, odontogramFileName, toSvgString } from "../model/odontogram";
import type { ToothStates } from "../model/odontogram";
import { useToothActions, useToothStates } from "../model/use-teeth";
import { Odontogram } from "./Odontogram";

/** Rend le schéma en PNG (via son SVG) et le télécharge. */
async function exportPng(states: ToothStates, vm: Pick<AnalysisViewModel, "ref">, labels: readonly string[]): Promise<void> {
  const svg = toSvgString(states, { title: `Schéma dentaire (FDI) · ${vm.ref || "démonstration"}`, labels });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  await new Promise<unknown>((ok, ko) => {
    img.onload = ok;
    img.onerror = ko;
    img.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contexte 2D indisponible.");
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
  if (!blob) throw new Error("Conversion PNG impossible.");
  downloadBlob(blob, odontogramFileName(vm.ref));
}

/**
 * Schéma dentaire (FDI) de l'analyse ouverte, branché sur l'espace de lecture :
 * dent filtrée ou de la détection sélectionnée, choix d'un nouveau numéro,
 * export. `onPick` : clic sur une dent (géré par la relecture).
 */
export interface AnalysisOdontogramProps {
  vm: AnalysisViewModel | null | undefined;
  onPick: (fdi: number) => void;
  reload: () => void;
}

export function AnalysisOdontogram({ vm, onPick, reload }: AnalysisOdontogramProps) {
  const states = useToothStates(vm);
  const labels = useAnomalyLabels();
  const tooth = useAnalysisWorkspace((s) => s.ui.tooth);
  const choosing = useAnalysisWorkspace((s) => s.ui.choosing);
  const showToast = useAnalysisWorkspace((s) => s.showToast);
  const current = useCurrentDetection();
  const teeth = useToothActions(vm, reload);

  const onExport = async () => {
    if (!vm) return;
    try {
      await exportPng(states, vm, labels);
      showToast("Schéma dentaire exporté (PNG).");
    } catch {
      showToast("Export du schéma impossible.");
    }
  };

  return (
    <Odontogram
      states={states}
      positions={POSITIONS}
      selectedTooth={tooth ?? current?.fdi}
      onPick={onPick}
      choosing={choosing}
      onChoose={teeth.choose}
      onCancelChoose={teeth.cancelChoose}
      onExport={onExport}
    />
  );
}
