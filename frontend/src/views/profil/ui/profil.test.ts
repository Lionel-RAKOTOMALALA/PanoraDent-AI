import { describe, expect, it } from "vitest";

import { describeAgent } from "./ProfilPage";

describe("profil : appareil d'une session", () => {
  it("reconnaît navigateur et système", () => {
    const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
    expect(describeAgent(chrome)).toBe("Chrome · Windows");
    expect(describeAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Gecko/20100101 Firefox/131.0")).toBe("Firefox · macOS");
    expect(describeAgent("")).toBe("Appareil inconnu");
  });
});
