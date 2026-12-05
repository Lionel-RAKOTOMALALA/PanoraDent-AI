import { describe, expect, it } from "vitest";

import { historyNeighbours, readHistorySelection, saveHistorySelection } from "./history-selection";

/** Stockage en mémoire, à la manière de sessionStorage. */
function memoire(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe("sélection de l'historique", () => {
  it("relit ce qui a été enregistré", () => {
    const s = memoire();
    saveHistorySelection({ search: "?statut=pending", ids: ["a", "b"] }, s);
    expect(readHistorySelection(s)).toEqual({ search: "?statut=pending", ids: ["a", "b"] });
  });

  it("ajoute le « ? » manquant et ignore une donnée illisible", () => {
    const s = memoire();
    s.setItem("panoradent.historique.selection", JSON.stringify({ search: "q=x", ids: ["a"] }));
    expect(readHistorySelection(s)?.search).toBe("?q=x");
    s.setItem("panoradent.historique.selection", "{pas du json");
    expect(readHistorySelection(s)).toBeNull();
    s.setItem("panoradent.historique.selection", JSON.stringify({ search: "", ids: [1, 2] }));
    expect(readHistorySelection(s)).toBeNull();
    expect(readHistorySelection(null)).toBeNull();
  });

  it("donne les voisines et le rang d'une analyse", () => {
    const sel = { search: "", ids: ["a", "b", "c"] };
    expect(historyNeighbours(sel, "a")).toEqual({ prev: null, next: "b", position: 1, total: 3 });
    expect(historyNeighbours(sel, "b")).toEqual({ prev: "a", next: "c", position: 2, total: 3 });
    expect(historyNeighbours(sel, "c")).toEqual({ prev: "b", next: null, position: 3, total: 3 });
    expect(historyNeighbours(sel, "z")).toBeNull();
    expect(historyNeighbours(null, "a")).toBeNull();
  });
});
