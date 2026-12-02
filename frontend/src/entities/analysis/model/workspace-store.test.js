import { beforeEach, describe, expect, it } from "vitest";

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
    etat().setDets([{ id: "d1", verdict: null }]);
    etat().setDets((ds) => ds.map((d) => ({ ...d, verdict: "confirmed" })));
    etat().setUi((u) => ({ ...u, closed: true }));
    expect(etat().dets).toEqual([{ id: "d1", verdict: "confirmed" }]);
    expect(etat().ui.closed).toBe(true);
  });

  it("reset efface l'analyse précédente (autre analyse ou sortie de la page)", () => {
    etat().setDets([{ id: "d1" }]);
    etat().patch({ sel: "d1", threshold: null });
    etat().reset();
    expect(etat().dets).toEqual([]);
    expect(etat().ui).toEqual(WORKSPACE_UI_INITIAL);
  });
});
