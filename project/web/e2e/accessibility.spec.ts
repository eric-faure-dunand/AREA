import { expect, test } from "@playwright/test";
import { axeViolations, simulateAnonymousVisitor } from "./helpers";

const PAGES = [
  { path: "/", title: "Accueil" },
  { path: "/login", title: "Se connecter" },
  { path: "/register", title: "Créer un compte" },
  { path: "/confirm#token=abc123", title: "Confirmation du compte" },
  {
    path: "/auth/callback?error=OIDC_FAILED",
    title: "Connexion",
  },
];

test.beforeEach(async ({ page }) => {
  await simulateAnonymousVisitor(page);
});

for (const { path, title } of PAGES) {
  test(`${path} has no WCAG A or AA violation`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();

    expect(await axeViolations(page)).toEqual([]);
  });
}

test("the login page has no violation in English either", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Langue").selectOption("en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in" }),
  ).toBeVisible();

  expect(await axeViolations(page)).toEqual([]);
});
