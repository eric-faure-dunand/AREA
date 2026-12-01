// Tests fonctionnels communs : le même scénario est joué contre chaque candidat,
// servi par nginx avec la CSP stricte (docker compose up).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const catalogue = JSON.parse(readFileSync(new URL("../../shared/about.json", import.meta.url), "utf8"));
const XSS_PAYLOAD = '<img src=x onerror="window.__xss = true">';

type Probe = { __csp: string[]; __xss?: boolean };

test.beforeEach(async ({ page }) => {
  // Relève chaque violation de CSP signalée par le navigateur pendant le chargement.
  await page.addInitScript(() => {
    const w = window as unknown as Probe;
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "NASA" })).toBeVisible();
});

const axeViolations = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze()
  ).violations.map((v) => `${v.id} (${v.nodes.length})`);

test("W1 : aucune violation de la CSP stricte", async ({ page }) => {
  expect(await page.evaluate(() => (window as unknown as Probe).__csp)).toEqual([]);
});

test("W1 : la feuille de style est appliquée sous la CSP", async ({ page }) => {
  const button = page.getByRole("button", { name: "Créer mon compte" });
  await expect(button).toHaveCSS("background-color", "rgb(11, 87, 208)");
});

test("W2 : axe ne relève aucune violation WCAG A et AA, en français et en anglais", async ({ page }) => {
  expect(await axeViolations(page)).toEqual([]);
  await page.getByLabel("Langue").selectOption("en");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});

test("W2 : le changement de langue traduit la page et met à jour l'attribut lang", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.getByLabel("Langue").selectOption("en");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Available services" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("W2 : le formulaire se remplit et s'envoie au clavier seul", async ({ page }) => {
  await page.keyboard.press("Tab"); // sélecteur de langue
  await page.keyboard.press("Tab");
  await page.keyboard.type("clavier@example.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("motdepasse");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Compte créé. Consultez vos e-mails pour le confirmer.");
});

test("W3 : appel typé accepté (201) puis erreur déclarée (409)", async ({ page }) => {
  await page.getByLabel("Adresse e-mail").fill("nouveau@example.com");
  await page.getByLabel(/Mot de passe/).fill("motdepasse");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("status")).toHaveText("Compte créé. Consultez vos e-mails pour le confirmer.");

  await page.getByLabel("Adresse e-mail").fill("taken@example.com");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("alert")).toHaveText("Cette adresse e-mail est déjà utilisée.");
});

test("W4 : les services affichés sont ceux du catalogue servi", async ({ page }) => {
  const shown = await page.getByRole("heading", { level: 3 }).allTextContents();
  expect(shown).toEqual(catalogue.services.map((s: { name: string }) => s.name));
});

test("W5 : une description HTML reste du texte inerte", async ({ page }) => {
  await expect(page.getByText(XSS_PAYLOAD)).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as Probe).__xss)).toBeUndefined();
});
