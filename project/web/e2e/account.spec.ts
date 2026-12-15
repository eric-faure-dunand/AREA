import { expect, test } from "@playwright/test";
import { simulateAnonymousVisitor, tabTo } from "./helpers";

test.beforeEach(async ({ page }) => {
  await simulateAnonymousVisitor(page);
});

test("a user signs in with the keyboard only", async ({ page }) => {
  await page.goto("/login");

  await tabTo(page, page.getByLabel("Adresse e-mail ou nom d’utilisateur"));
  await page.keyboard.type("ada");
  await page.keyboard.press("Tab");
  await page.keyboard.type("correct horse");
  await page.keyboard.press("Enter");

  await expect(page.getByText("Bonjour ada !")).toBeVisible();
  await expect(page.getByText("Connecté en tant que ada")).toBeVisible();
});

test("wrong credentials are announced", async ({ page }) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({ status: 401, json: { code: "INVALID_CREDENTIALS" } }),
  );
  await page.goto("/login");

  await page.getByLabel("Adresse e-mail ou nom d’utilisateur").fill("ada");
  await page.getByLabel("Mot de passe").fill("wrong");
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "Identifiant ou mot de passe incorrect.",
  );
});

test("a visitor creates an account", async ({ page }) => {
  await page.goto("/register");

  await page.getByLabel("Adresse e-mail").fill("ada@example.com");
  await page.getByLabel("Nom d’utilisateur").fill("ada");
  await page
    .getByLabel("Mot de passe (8 caractères minimum)")
    .fill("correct horse");
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  await expect(page.getByRole("status")).toHaveText(
    "Compte créé. Ouvrez le lien reçu par e-mail pour le confirmer.",
  );
});

test("the confirmation link confirms the account", async ({ page }) => {
  await page.goto("/confirm?token=abc123");

  await expect(page.getByText("Votre compte est confirmé.")).toBeVisible();
});

test("the language choice translates the page and is kept", async ({
  page,
}) => {
  await page.goto("/login");

  await page.getByLabel("Langue").selectOption("en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in" }),
  ).toBeVisible();
});
