import { afterEach, describe, expect, it, vi } from "vitest";

import { httpClient, toAppError } from "@/shared/api";

import { fetchReportDownload, fetchReportPreview, toReportParams } from "./report-api";

afterEach(() => vi.restoreAllMocks());

describe("compte rendu : requêtes vers le serveur", () => {
  it("options de l'écran → paramètres ; brouillon et téléchargement distincts", () => {
    expect(toReportParams({ image: false, comments: true, rejected: true })).toEqual({
      image: false, commentaires: true, rejetees: true, brouillon: false, telecharger: false,
    });
    expect(toReportParams(undefined, { draft: true })).toMatchObject({ image: true, rejetees: false, brouillon: true });
  });

  it("aperçu et téléchargement : même route, PDF reçu dans une enveloppe JSON", async () => {
    const get = vi.spyOn(httpClient, "get").mockResolvedValue({
      data: { nom: "compte-rendu-PDX-1-brouillon.pdf", type: "application/pdf", contenu: btoa("%PDF-1.4") },
    });
    const apercu = await fetchReportPreview("a1", { image: true, comments: false, rejected: false }, { draft: true });
    expect(apercu.fileName).toBe("compte-rendu-PDX-1-brouillon.pdf");
    expect(apercu.blob.type).toBe("application/pdf");
    expect(await apercu.blob.text()).toBe("%PDF-1.4");
    expect(get).toHaveBeenLastCalledWith("/analyses/a1/compte-rendu", {
      params: { image: true, commentaires: false, rejetees: false, brouillon: true, telecharger: false, enveloppe: true },
    });
    await fetchReportDownload("a1", { image: true, comments: true, rejected: true });
    expect(get.mock.calls.at(-1)?.[1]?.params).toMatchObject({ telecharger: true, brouillon: false, rejetees: true, enveloppe: true });
  });

  it("le message du serveur remonte tel quel", async () => {
    const corps = { code: "analyse_non_cloturee", message: "Clôturez la relecture pour produire le compte rendu." };
    vi.spyOn(httpClient, "get").mockRejectedValue({ response: { status: 409, data: corps } });
    const erreur = toAppError(await fetchReportDownload("a1", {}).catch((e: unknown) => e));
    expect(erreur.message).toBe("Clôturez la relecture pour produire le compte rendu.");
    expect(erreur.serverCode).toBe("analyse_non_cloturee");
  });
});
