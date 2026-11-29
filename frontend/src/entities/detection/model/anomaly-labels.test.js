import { describe, expect, it } from "vitest";

import { ANOMALY_LABELS } from "./detection";
import { anomalyLabelsFor } from "./anomaly-labels";

describe("classes d'anomalies proposées à l'écran", () => {
  it("sans liste connue : toutes, jamais une classe cachée par défaut", () => {
    for (const inconnu of [null, undefined, [], "caries"]) expect(anomalyLabelsFor(inconnu)).toEqual(ANOMALY_LABELS);
  });

  it("modèle à trois classes : la carie profonde disparaît, l'ordre de la maquette est gardé", () => {
    expect(anomalyLabelsFor(["impacted_tooth", "periapical_lesion", "caries"])).toEqual(["caries", "periapical_lesion", "impacted_tooth"]);
  });

  it("une classe déjà présente dans l'analyse reste proposée (analyse plus ancienne)", () => {
    const classes = ["caries", "periapical_lesion", "impacted_tooth"];
    expect(anomalyLabelsFor(classes, ["tooth", "deep_caries", "caries"])).toEqual(["caries", "deep_caries", "periapical_lesion", "impacted_tooth"]);
  });

  it("les noms inconnus sont ignorés", () => {
    expect(anomalyLabelsFor(["caries", "inconnue"], ["autre"])).toEqual(["caries"]);
  });
});
