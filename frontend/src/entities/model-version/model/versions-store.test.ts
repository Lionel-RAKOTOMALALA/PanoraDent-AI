import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchModelVersions = vi.fn();
vi.mock("../api/model-version-api", () => ({ fetchModelVersions: (...a: unknown[]) => fetchModelVersions(...a) }));

const { chargerModelVersions, invalidateModelVersions, useModelVersionsStore } = await import("./use-model-versions");

describe("versions du registre partagées (store)", () => {
  beforeEach(() => {
    fetchModelVersions.mockReset();
    useModelVersionsStore.setState({ versions: null, lu: 0, enCours: null });
  });

  it("une seule lecture à la fois, puis gardée en cache", async () => {
    fetchModelVersions.mockResolvedValue([{ version: "v1" }]);
    await Promise.all([chargerModelVersions(), chargerModelVersions()]);
    await chargerModelVersions();
    expect(fetchModelVersions).toHaveBeenCalledTimes(1);
    expect(useModelVersionsStore.getState().versions).toEqual([{ version: "v1" }]);
  });

  it("relue après l'activation d'une version (invalidation)", async () => {
    fetchModelVersions.mockResolvedValueOnce([{ version: "v1" }]).mockResolvedValueOnce([{ version: "v2" }]);
    await chargerModelVersions();
    invalidateModelVersions();
    await chargerModelVersions();
    expect(fetchModelVersions).toHaveBeenCalledTimes(2);
    expect(useModelVersionsStore.getState().versions).toEqual([{ version: "v2" }]);
  });

  it("sans accès au registre : liste vide (l'écran garde toutes les classes)", async () => {
    fetchModelVersions.mockRejectedValue(new Error("403"));
    await chargerModelVersions();
    expect(useModelVersionsStore.getState().versions).toEqual([]);
  });
});
