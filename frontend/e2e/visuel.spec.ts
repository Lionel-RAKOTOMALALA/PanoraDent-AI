import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * Captures de référence de toutes les pages (refonte de l'interface en shadcn/ui).
 *
 * Ce parcours ne sert qu'à comparer l'apparence AVANT et APRÈS un lot de la refonte :
 * il ne tourne que si `VISUEL=1` (jamais en intégration continue : le rendu des polices
 * dépend du système). Il vise une stack de test NEUVE (`docker-compose.e2e.yml`) : les
 * données qu'il crée (comptes, une analyse) sont donc toujours les mêmes.
 *
 *   # 1. références, sur le code d'avant la modification
 *   VISUEL=1 E2E_BASE_URL=http://localhost:3100 npx playwright test e2e/visuel.spec.ts --update-snapshots
 *   # 2. comparaison, sur le code modifié (stack refaite à neuf)
 *   VISUEL=1 E2E_BASE_URL=http://localhost:3100 npx playwright test e2e/visuel.spec.ts
 *
 * Les images de référence (`visuel.spec.ts-snapshots/`) ne sont pas versionnées.
 */

test.skip(!process.env.VISUEL, "captures de référence : VISUEL=1 seulement");
test.describe.configure({ mode: "serial", timeout: 300_000 }); // une dizaine de captures par test

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PANO = path.join(ICI, "fixtures", "panoramique-inscriptions.png");
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@e2e.example.org";
const PRATICIEN = "praticien.visuel@e2e.example.org";
const LECTEUR = "lecteur.visuel@e2e.example.org";

// Tolérance : quelques pixels d'anticrénelage et l'heure affichée varient d'une prise à l'autre.
const CAPTURE = { fullPage: true, animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, timeout: 30_000 } as const;
const BUREAU = { width: 1440, height: 1000 };
const TELEPHONE = { width: 390, height: 844 };

async function signIn(page: Page, email: string, arrivee: RegExp) {
  await page.context().clearCookies(); // une session déjà ouverte redirigerait la page de connexion
  await page.goto("/connexion");
  await page.getByRole("link", { name: "Continuer avec Google" }).click();
  await page.waitForURL(/\/api\/v1\/auth\/fake\/autoriser/);
  await page.locator("input[name=email]").fill(email);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(arrivee);
}

/** Attend une page stable : réseau calme, polices chargées, pas d'indicateur de chargement. */
async function stable(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function capturer(page: Page, chemin: string, nom: string, { sombre = false } = {}) {
  await page.goto(chemin);
  await stable(page);
  if (sombre) {
    await page.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
    });
    await page.waitForTimeout(200);
  }
  // Masqués : ce qui change d'une prise à l'autre (heures, sessions du journal, ligne
  // « analysée le … à … » de la visionneuse, aperçu du PDF).
  const masques = ["time", ".sess", ".sess-day", ".trace", "iframe", "embed", "object"];
  await expect(page).toHaveScreenshot(`${nom}.png`, { ...CAPTURE, mask: masques.map((s) => page.locator(s)) });
}

let analyse = null as string | null;

test("préparer : comptes, une analyse confiée au lecteur", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, ADMIN_EMAIL, /\/admin\/comptes/);
  const roles: { id: string; libelle: string }[] = await (await page.request.get("/api/v1/roles")).json();
  for (const [email, libelle, prenom] of [[PRATICIEN, "Praticien", "Hery"], [LECTEUR, "Lecteur", "Lova"]]) {
    const r = await page.request.post("/api/v1/utilisateurs", {
      data: { email, nom: "Visuel", prenom, role_id: roles.find((x) => x.libelle === libelle)!.id, modes_connexion: ["google"] },
    });
    expect([201, 409]).toContain(r.status());
  }
  await signIn(page, PRATICIEN, /\/tableau-de-bord/);
  await page.goto("/nouvelle-analyse");
  await page.setInputFiles("#file", PANO);
  await page.getByRole("button", { name: "Confirmer et lancer l’analyse" }).click();
  await expect(page.locator("[data-etat=import-termine]")).toBeVisible({ timeout: 120_000 });
  const [premiere]: { id: string }[] = await (await page.request.get("/api/v1/analyses?mine=true")).json();
  analyse = premiere.id;
  const lecteurs: { id: string; email: string }[] = await (await page.request.get("/api/v1/lecteurs")).json();
  const r = await page.request.put(`/api/v1/analyses/${analyse}/lecteurs`, {
    data: { lecteurs: [lecteurs.find((l) => l.email === LECTEUR)!.id] },
  });
  expect(r.status()).toBe(200);
});

test("pages publiques", async ({ page }) => {
  await page.setViewportSize(BUREAU);
  for (const [chemin, nom] of [["/", "accueil"], ["/connexion", "connexion"], ["/mot-de-passe-oublie", "mot-de-passe-oublie"],
    ["/mentions", "mentions"], ["/design-system", "design-system"]]) {
    await capturer(page, chemin, `public-${nom}`);
  }
  await page.setViewportSize(TELEPHONE);
  await capturer(page, "/connexion", "public-connexion-telephone");
});

test("administrateur", async ({ page }) => {
  await page.setViewportSize(BUREAU);
  await signIn(page, ADMIN_EMAIL, /\/admin\/comptes/);
  for (const ecran of ["comptes", "roles", "audit", "supervision", "cabinet", "documents", "demandes-acces", "modeles"]) {
    await capturer(page, `/admin/${ecran}`, `admin-${ecran}`);
  }
  await capturer(page, "/admin/comptes", "admin-comptes-sombre", { sombre: true });
  await capturer(page, "/performance", "admin-performance");
  await capturer(page, "/profil", "admin-profil");
});

test("praticien", async ({ page }) => {
  await page.setViewportSize(BUREAU);
  await signIn(page, PRATICIEN, /\/tableau-de-bord/);
  await capturer(page, "/tableau-de-bord", "praticien-tableau-de-bord");
  await capturer(page, "/tableau-de-bord", "praticien-tableau-de-bord-sombre", { sombre: true });
  await capturer(page, "/historique", "praticien-historique");
  await capturer(page, "/nouvelle-analyse", "praticien-nouvelle-analyse");
  await capturer(page, `/analyses/${analyse}`, "praticien-analyse");
  await capturer(page, `/analyses/${analyse}/compte-rendu`, "praticien-compte-rendu");
  await capturer(page, "/profil", "praticien-profil");
  await page.setViewportSize(TELEPHONE);
  await capturer(page, "/historique", "praticien-historique-telephone");
  await capturer(page, "/tableau-de-bord", "praticien-tableau-de-bord-telephone");
});

test("lecteur", async ({ page }) => {
  await page.setViewportSize(BUREAU);
  await signIn(page, LECTEUR, /\/tableau-de-bord/);
  await capturer(page, "/tableau-de-bord", "lecteur-tableau-de-bord");
  await capturer(page, "/historique", "lecteur-historique");
  await capturer(page, `/analyses/${analyse}`, "lecteur-analyse");
});
