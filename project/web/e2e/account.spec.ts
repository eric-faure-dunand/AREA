import { expect, test, type Route } from "@playwright/test";
import { simulateAnonymousVisitor, tabTo } from "./helpers";

test.beforeEach(async ({ page }) => {
  await simulateAnonymousVisitor(page);
});

test("a user signs in with the keyboard only", async ({ page }) => {
  await page.goto("/login");

  await tabTo(page, page.getByLabel("Adresse e-mail ou nom d’utilisateur"));
  await page.keyboard.type("alice");
  await page.keyboard.press("Tab");
  await page.keyboard.type("correct horse");
  await page.keyboard.press("Enter");

  await expect(page.getByText("Bonjour alice !")).toBeVisible();
  await expect(page.getByText("Connecté en tant que alice")).toBeVisible();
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
  await page.getByLabel("Nom d’utilisateur (3 à 32 caractères)").fill("ada");
  await page
    .getByLabel("Mot de passe (12 caractères minimum)")
    .fill("correct horse");
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  await expect(page.getByRole("status")).toHaveText(
    "Compte créé. Ouvrez le lien reçu par e-mail pour le confirmer.",
  );
});

test("a password shorter than the server accepts is not sent", async ({
  page,
}) => {
  const registrations: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/register") {
      registrations.push(request.url());
    }
  });
  await page.goto("/register");

  await page.getByLabel("Adresse e-mail").fill("ada@example.com");
  await page
    .getByLabel("Nom d’utilisateur (3 à 32 caractères)")
    .pressSequentially("ada");
  const password = page.getByLabel("Mot de passe (12 caractères minimum)");
  await password.pressSequentially("elevenchars");
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  await expect(password).toBeFocused();
  expect(
    await password.evaluate(
      (input: HTMLInputElement) => input.validity.tooShort,
    ),
  ).toBe(true);
  expect(registrations).toEqual([]);
});

test("the confirmation link confirms the account", async ({ page }) => {
  let confirmations = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/auth/confirm"
    ) {
      confirmations += 1;
    }
  });
  await page.goto("/confirm#token=abc123");

  await expect(page.getByText("Votre compte est confirmé.")).toBeVisible();
  await expect(page).toHaveURL(/\/confirm$/);
  expect(confirmations).toBe(1);
});

for (const timing of ["before", "after"] as const) {
  test(`opens another confirmation link in the same tab (${timing === "before" ? "first response already received" : "first response arrives last"})`, async ({
    page,
  }) => {
    const requests: Route[] = [];
    await page.route("**/api/auth/confirm", (route) => {
      requests.push(route);
    });
    await page.goto("/confirm#token=first");
    await expect.poll(() => requests.length).toBe(1);
    await expect(page).toHaveURL(/\/confirm$/);
    const first = requests[0];
    expect(first).toBeDefined();
    const confirmed = page.getByText("Votre compte est confirmé.");
    if (timing === "before") {
      await first.fulfill({ status: 204 });
      await expect(confirmed).toBeVisible();
    }

    await page.evaluate(() => {
      window.location.hash = "token=second";
    });
    await expect.poll(() => requests.length).toBe(2);
    await expect(page).toHaveURL(/\/confirm$/);
    await expect(page.getByRole("status")).toHaveText(/confirmation.*cours/i);
    await expect(confirmed).toHaveCount(0);
    const second = requests[1];
    expect(second).toBeDefined();
    await second.fulfill({ status: 400, json: { code: "TOKEN_EXPIRED" } });
    const expired = page.getByText("Ce lien de confirmation a expiré.");
    await expect(expired).toBeVisible();
    if (timing === "after") {
      await first.fulfill({ status: 204 });
      await page.waitForLoadState("networkidle");
    }
    await expect(expired).toBeVisible();
    expect(requests).toHaveLength(2);
  });
}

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
