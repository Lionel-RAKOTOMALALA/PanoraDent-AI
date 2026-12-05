import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

/**
 * Correction d'une détection, au plus court : le formulaire s'ouvre sous la
 * carte sélectionnée, une barre « Annuler / Enregistrer » apparaît sur
 * l'image, Entrée enregistre, Échap annule, le double-clic sur un cadre lance
 * la correction. Seuil à 0 % : toutes les détections du modèle factice sont listées.
 */

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PANO = path.join(ICI, "fixtures", "panoramique-inscriptions.png");

test("correction fluide : formulaire sous la carte, barre sur l'image, Entrée, Échap, double-clic", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByRole("link", { name: "Continuer avec Google" }).click();
  await page.locator("input[name=email]").fill("admin@e2e.example.org");
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/admin\/comptes/);
  const email = `corr.${Date.now()}@e2e.example.org`;
  const roles = await (await page.request.get("/api/v1/roles")).json();
  const r = await page.request.post("/api/v1/utilisateurs", { data: { email, nom: "Test", prenom: "Corr", role_id: roles.find((x: { libelle: string }) => x.libelle === "Praticien").id, modes_connexion: ["google"] } });
  expect(r.status()).toBe(201);
  await page.context().clearCookies();
  await page.goto("/connexion");
  await page.getByRole("link", { name: "Continuer avec Google" }).click();
  await page.locator("input[name=email]").fill(email);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/tableau-de-bord/);
  await page.goto("/nouvelle-analyse");
  await page.setInputFiles("#file", PANO);
  await page.getByRole("button", { name: "Confirmer et lancer l’analyse" }).click();
  await expect(page.locator("[data-etat=import-termine]")).toBeVisible({ timeout: 90_000 });
  const [a] = await (await page.request.get("/api/v1/analyses?mine=true")).json();
  await page.goto(`/analyse?id=${a.id}`);
  await page.getByRole("button", { name: /Seuil et filtres/ }).click();
  await page.locator("#thr").fill("0");
  await page.locator(".row").first().click();

  // Bouton « Corriger » sous la carte : le formulaire prend sa place.
  await page.getByTestId("verdict-rapide").getByRole("button", { name: "Corriger" }).click();
  const form = page.getByTestId("correction-q");
  await expect(form).toBeVisible();
  await expect(form).toBeInViewport();
  await expect(page.getByTestId("correction-image")).toBeVisible();

  // Échap annule : le type d'origine revient.
  const avant = await form.locator("#qType").inputValue();
  const autre = (await form.locator("#qType option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))).find((v) => v !== avant)!;
  await form.locator("#qType").selectOption(autre);
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await page.keyboard.press("c");
  await expect(page.getByTestId("correction-q").locator("#qType")).toHaveValue(avant);

  // Entrée enregistre, depuis la liste déroulante.
  await page.getByTestId("correction-q").locator("#qType").selectOption(autre);
  await page.getByTestId("correction-q").locator("#qType").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Correction enregistrée/)).toBeVisible();
  await expect(page.getByTestId("correction-image")).toBeHidden();

  // Double-clic sur un cadre, puis « Enregistrer » sur l'image.
  await page.locator(".stage [data-det][aria-label*=\"Carie,\"]").first().locator("rect").first().dblclick({ force: true });
  await expect(page.getByTestId("correction-image")).toBeVisible();
  // Sans changement : on sort sans verdict.
  await page.getByTestId("correction-image").getByRole("button", { name: /Enregistrer/ }).click();
  await expect(page.getByText(/Aucune modification/)).toBeVisible();
  await expect(page.getByTestId("correction-image")).toBeHidden();
  // Avec le cadre déplacé (poignée) : enregistrée depuis l'image.
  await page.locator(".stage [data-det][aria-label*=\"Carie,\"]").first().locator("rect").first().dblclick({ force: true });
  const p = (await page.locator("[data-handle=br]").boundingBox())!;
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
  await page.mouse.down();
  await page.mouse.move(p.x + 25, p.y + 15, { steps: 5 });
  await page.mouse.up();
  await page.getByTestId("correction-image").getByRole("button", { name: /Enregistrer/ }).click();
  await expect(page.getByText(/Correction enregistrée : dent \d+, carie\./)).toBeVisible();
  await expect(page.getByTestId("correction-image")).toBeHidden();
});
