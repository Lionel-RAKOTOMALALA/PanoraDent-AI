import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
const put = vi.fn();
vi.mock("@/shared/api", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/shared/api")>();
  return { ...real, httpClient: { get: vi.fn(), post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a), patch: (...a: unknown[]) => put(...a), delete: vi.fn() } };
});

const { makeClosure } = await import("./closure-api");
type ClosureTarget = import("./closure-api").ClosureTarget;

describe("clôture de l'analyse", () => {
  beforeEach(() => {
    post.mockReset();
    put.mockReset();
  });

  it("démonstration : rien n'est envoyé, l'auteur est le relecteur", async () => {
    const closure = makeClosure({ demo: true } as ClosureTarget, "Dr Démo");
    await closure.saveConclusion("RAS");
    expect(await closure.close("RAS")).toMatchObject({ closed: true, closedBy: "Dr Démo", conclusion: "RAS" });
    expect(await closure.reopen("motif")).toEqual({ closed: false, closedAt: null, closedBy: null });
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it("vraie analyse : clôture et réouverture partent au serveur avec leur texte", async () => {
    post.mockResolvedValue({ data: { id: "a1" } });
    const closure = makeClosure({ id: "a1", api: { id: "a1" } } as ClosureTarget, "Dr X");
    await closure.close("RAS");
    await closure.reopen("compléter la dent 24");
    expect(post).toHaveBeenNthCalledWith(1, "/analyses/a1/cloturer", { conclusion: "RAS" });
    expect(post.mock.calls[1][0]).toBe("/analyses/a1/rouvrir");
  });
});
