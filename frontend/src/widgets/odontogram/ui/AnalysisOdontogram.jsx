import { useAnalysisWorkspace, useCurrentDetection } from "@/entities/analysis";
import { useAnomalyLabels } from "@/entities/detection";
import { downloadBlob } from "@/shared/lib";

import { POSITIONS, odontogramFileName, toSvgString } from "../model/odontogram";
import { useToothActions, useToothStates } from "../model/use-teeth";
import { Odontogram } from "./Odontogram";

/** Rend le schéma en PNG (via son SVG) et le télécharge. */
async function exportPng(states, vm, labels) {
  const svg = toSvgString(states, { title: `Schéma dentaire (FDI) · ${vm.ref || "démonstration"}`, labels });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const img = new Image();
  await new Promise((ok, ko) => {
    img.onload = ok;
    img.onerror = ko;
    img.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext("2d").drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  downloadBlob(blob, odontogramFileName(vm.ref));
}

/**
 * Schéma dentaire (FDI) de l'analyse ouverte, branché sur l'espace de lecture :
 * dent filtrée ou de la détection sélectionnée, choix d'un nouveau numéro,
 * export. `onPick` : clic sur une dent (géré par la relecture).
 */
export function AnalysisOdontogram({ vm, onPick, reload }) {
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
