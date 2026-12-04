import { beforeEach, describe, expect, it } from "vitest";

import type { ViewDetection } from "./types";
import { NO_LAYER, WORKSPACE_UI_INITIAL, useAnalysisWorkspace } from "./workspace-store";

const etat = () => useAnalysisWorkspace.getState();

describe("espace de lecture d'une analyse (store)", () => {
  beforeEach(() => etat().reset());

  it("part de l'état d'ouverture : aucune détection, seuil 50, toutes les couches", () => {
    expect(etat().dets).toEqual([]);
    expect(etat().ui).toEqual(WORKSPACE_UI_INITIAL);
  });

  it("patch fusionne un objet ou le résultat d'une fonction de l'état courant", () => {
    etat().patch({ sel: "d1", tab: "assistant" });
    etat().patch((u) => ({ show: u.show.caries ? NO_LAYER : u.show }));
    expect(etat().ui).toMatchObject({ sel: "d1", tab: "assistant", show: NO_LAYER, threshold: 50 });
  });

  it("setDets et setUi acceptent une valeur ou une fonction", () => {
    etat().setDets([{ id: "d1", verdict: null }] as unknown as ViewDetection[]);
    etat().setDets((ds) => ds.map((d) => ({ ...d, verdict: "confirmed" })));
    etat().setUi((u) => ({ ...u, closed: true }));
    expect(etat().dets).toEqual([{ id: "d1", verdict: "confirmed" }]);
    expect(etat().ui.closed).toBe(true);
  });

  it("reset efface l'analyse précédente (autre analyse ou sortie de la page)", () => {
    etat().setDets([{ id: "d1" }] as ViewDetection[]);
    etat().patch({ sel: "d1", threshold: null });
    etat().reset();
    expect(etat().dets).toEqual([]);
    expect(etat().ui).toEqual(WORKSPACE_UI_INITIAL);
  });
});

describe("gestes communs de l'espace de lecture", () => {
  beforeEach(() => etat().reset());

  it("couches : une seule, puis toutes masquées ou toutes affichées", () => {
    etat().toggleLayer("caries");
    expect(etat().ui.show.caries).toBe(false);
    etat().toggleAllLayers();
    expect(etat().ui.show).toEqual(NO_LAYER);
    etat().toggleAllLayers();
    expect(Object.values(etat().ui.show).every(Boolean)).toBe(true);
  });

  it("run : occupé pendant le geste, un seul à la fois, erreur affichée sans exception", async () => {
    let fini!: (valeur?: unknown) => void;
    const geste = etat().run(() => new Promise((ok) => (fini = ok)));
    expect(etat().ui.busy).toBe(true);
    expect(await etat().run(async () => {})).toBe(false);
    fini();
    expect(await geste).toBe(true);
    expect(etat().ui.busy).toBe(false);
    expect(await etat().run(async () => Promise.reject(new Error("refusé")))).toBe(false);
    expect(etat().toast!.text).toBeTruthy();
    expect(etat().ui.busy).toBe(false);
  });

  it("clôture fusionnée ; reset efface clôture et message", () => {
    etat().setClosure({ conclusion: "RAS" });
    etat().setClosure({ closedBy: "Dr X" });
    expect(etat().closure).toMatchObject({ conclusion: "RAS", closedBy: "Dr X" });
    etat().showToast("ok", () => {});
    etat().reset();
    expect(etat().closure.conclusion).toBe("");
    expect(etat().toast).toBeNull();
  });
});
