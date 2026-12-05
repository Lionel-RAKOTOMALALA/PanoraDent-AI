import { expect, test } from "@playwright/test";

/**
 * Refonte de l'écran d'analyse : on passe d'une analyse à l'autre dans la
 * sélection de l'historique (boutons et touches [ ]), puis le fil d'Ariane
 * ramène à l'historique avec les mêmes filtres.
 */

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@e2e.example.org";

test("précédente / suivante dans la sélection, retour à l'historique filtré", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByRole("link", { name: "Continuer avec Google" }).click();
  await page.waitForURL(/\/api\/v1\/auth\/fake\/autoriser/);
  await page.locator("input[name=email]").fill(ADMIN_EMAIL);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/admin\/comptes/);

  // Sélection : tout le cabinet, triée par référence.
  await page.goto("/historique");
  await page.locator("#owner").selectOption("all");
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await page.locator("#sort").selectOption("reference:asc");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/tri=reference/);
  await page.waitForLoadState("networkidle"); // la liste triée est arrivée
  const liens = page.locator("tbody tr").getByRole("link", { name: /Ouvrir/ });
  await expect(liens.first()).toBeVisible();
  const ids = (await liens.evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))).map((h) => h.split("/").pop());
  test.skip(ids.length < 2, "il faut au moins deux analyses dans l'historique (créées par les parcours précédents)");
  const filtres = new URL(page.url()).searchParams;

  // La première : pas de précédente, la suivante mène à la deuxième ligne.
  await liens.first().click();
  await page.waitForURL(`**/analyses/${ids[0]}`);
  const nav = page.getByRole("group", { name: "Analyses de la sélection" });
  await expect(nav).toContainText(`1/${ids.length}`);
  await expect(nav.getByRole("link", { name: "Analyse précédente" })).toHaveAttribute("aria-disabled", "true");
  await nav.getByRole("link", { name: "Analyse suivante" }).click();
  await page.waitForURL(`**/analyses/${ids[1]}`);
  await expect(nav).toContainText(`2/${ids.length}`);

  // Au clavier : [ revient à la précédente.
  await page.keyboard.press("[");
  await page.waitForURL(`**/analyses/${ids[0]}`);

  // Le fil d'Ariane ramène à l'historique avec les mêmes filtres.
  await page.getByRole("navigation", { name: "Fil d’Ariane" }).getByRole("link", { name: "Historique" }).click();
  await page.waitForURL(/\/historique/);
  const retour = new URL(page.url()).searchParams;
  expect(Object.fromEntries(retour)).toMatchObject(Object.fromEntries(filtres));
  await expect(page.locator("#owner")).toHaveValue("all");
});
