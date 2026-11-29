import { describe, expect, it } from "vitest";

import { classesOfVersion } from "./use-model-versions";

const versions = [
  { version: "dentex-2026.11b", anomalyClasses: null },
  { version: "dentex-2026.11c", anomalyClasses: ["caries", "periapical_lesion", "impacted_tooth"] },
];

describe("classes d'une version par son nom", () => {
  it("la liste de la version, null si elle est inconnue, sans liste, ou si le registre est illisible", () => {
    expect(classesOfVersion(versions, "dentex-2026.11c")).toEqual(["caries", "periapical_lesion", "impacted_tooth"]);
    expect(classesOfVersion(versions, "dentex-2026.11b")).toBeNull();
    expect(classesOfVersion(versions, "autre")).toBeNull();
    expect(classesOfVersion(null, "dentex-2026.11c")).toBeNull();
  });
});
