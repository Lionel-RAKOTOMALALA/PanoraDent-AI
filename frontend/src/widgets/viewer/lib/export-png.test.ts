import { describe, expect, it } from "vitest";

import type { ViewDetection } from "@/entities/analysis";
import { isVisible, normalizeAnalysis, realViewModel } from "@/entities/analysis";

import { buildAnnotations, exportFileName } from "./export-png";

const ALL = { tooth: true, caries: true, deep_caries: true, periapical_lesion: true, impacted_tooth: true };

describe("export de l'image annotée", () => {
  const analysis = normalizeAnalysis({
    id: "x",
    reference: "PDX-2026-0042",
    created_at: "2026-11-20T10:00:00",
    model_version: "yolo-1.0",
    inference_mode: "real",
    image_key: "x.png",
    report_key: null,
    width: 1000,
    height: 500,
    statut: "terminee",
    duree_ms: 1500,
    detections: [
      { id: "t", label: "tooth", fdi: 36, confidence: 0.99, x: 0.1, y: 0.2, w: 0.05, h: 0.2, source: "model" },
      { id: "k", label: "caries", fdi: 36, confidence: 0.8, x: 0.1, y: 0.3, w: 0.02, h: 0.04, source: "model" },
      { id: "p", label: "periapical_lesion", fdi: 36, confidence: 0.3, x: 0.1, y: 0.35, w: 0.03, h: 0.03, source: "model" },
    ],
  });
  const vm = realViewModel(analysis, { imageUrl: "/storage/x", number: 42 });

  it("l'export reprend exactement ce qui est affiché", () => {
    const visible = (d: ViewDetection): boolean => isVisible(d, { show: ALL, threshold: 50 });
    const shapes = buildAnnotations(vm, vm.dets, { visible, show: ALL });
    expect(shapes.map((s) => s.kind)).toEqual(["tooth", "detection"]);
    expect(shapes[1]).toMatchObject({ text: "36 · 80 % · Carie", dashed: false });
    expect(buildAnnotations(vm, vm.dets, { visible, show: { ...ALL, tooth: false } })).toHaveLength(1);
  });

  it("nom du fichier exporté : la référence anonyme seule", () => {
    expect(exportFileName(vm)).toBe("panoradent-PDX-2026-0042-annotee.png");
  });
});
