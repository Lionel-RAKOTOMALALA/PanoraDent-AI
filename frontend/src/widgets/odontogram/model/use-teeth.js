import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { aboveThreshold, declareToothAbsent, postVerdict, useAnalysisWorkspace, withdrawToothAbsent } from "@/entities/analysis";
import { Verdict } from "@/entities/detection";

import { toothStates } from "./odontogram";

/**
 * État de chaque dent de l'analyse ouverte. Le schéma montre ce que montre
 * l'image : les anomalies au-dessus du seuil affiché (curseur, ou seuils du
 * modèle par classe).
 */
export function useToothStates(vm) {
  const { dets, threshold, thresholds } = useAnalysisWorkspace(
    useShallow((s) => ({ dets: s.dets, threshold: s.ui.threshold, thresholds: s.ui.thresholds })),
  );
  return useMemo(() => {
    if (!vm) return {};
    const shown = dets.filter((d) => aboveThreshold(d, { threshold, thresholds }));
    return toothStates({ teeth: vm.teeth, dets: shown, absentTeeth: vm.absentTeeth, incoherences: vm.incoherences });
  }, [vm, dets, threshold, thresholds]);
}

/**
 * Numérotation (sprint 7) : renuméroter, rejeter une dent, la déclarer absente
 * ou retirer la déclaration. Le serveur recalcule numéros et incohérences, on
 * relit l'analyse (`reload`).
 */
export function useToothActions(vm, reload) {
  const espace = useAnalysisWorkspace.getState;
  const runToothAction = (call, success, after) => {
    if (!vm?.api) return;
    espace().run(async () => {
      await call();
      reload();
      if (after) after();
      espace().showToast(success);
    });
  };
  return {
    renumber: (t) => espace().patch({ choosing: { toothId: t.id, fdi: t.fdi } }),
    choose: (fdi) => {
      const c = espace().ui.choosing;
      espace().patch({ choosing: null });
      if (!c || fdi === c.fdi) return;
      runToothAction(() => postVerdict(vm.api, c.toothId, Verdict.CORRECT, { fdi }), `Dent ${c.fdi} renumérotée ${fdi} ; ses anomalies suivent.`, () => espace().patch({ tooth: fdi }));
    },
    cancelChoose: () => espace().patch({ choosing: null }),
    rejectTooth: (t) => runToothAction(() => postVerdict(vm.api, t.id, Verdict.REJECT), `Détection de la dent ${t.fdi} rejetée.`),
    declareAbsent: (fdi) => runToothAction(() => declareToothAbsent(vm.id, fdi), `Dent ${fdi} déclarée absente.`),
    withdrawAbsent: (fdi) => runToothAction(() => withdrawToothAbsent(vm.id, fdi), `Déclaration d'absence de la dent ${fdi} retirée.`),
  };
}
