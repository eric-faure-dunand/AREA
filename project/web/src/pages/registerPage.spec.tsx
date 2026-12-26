import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anonymousResponder,
  type FetchCall,
  jsonResponse,
  stubFetch,
} from "../api/testFetch";
import { renderAppAt } from "../testRender";

afterEach(() => {
  vi.unstubAllGlobals();
});

function respondToRegister(registerResponse: () => Response) {
  return stubFetch((call: FetchCall) =>
    call.path === "/api/auth/register"
      ? registerResponse()
      : anonymousResponder(call),
  );
}

async function fillRegister(email: string) {
  await userEvent.type(await screen.findByLabelText("Adresse e-mail"), email);
  await userEvent.type(
    screen.getByLabelText("Nom d’utilisateur (3 à 32 caractères)"),
    "ada",
  );
  await userEvent.type(
    screen.getByLabelText("Mot de passe (12 caractères minimum)"),
    "correct horse",
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Créer mon compte" }),
  );
}

describe("RegisterPage", () => {
  it("creates the account in the interface language", async () => {
    const calls = respondToRegister(() =>
      jsonResponse({ id: "1", email: "ada@example.com" }, 201),
    );
    await renderAppAt("/register");

    await fillRegister("ada@example.com");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Compte créé. Ouvrez le lien reçu par e-mail pour le confirmer.",
    );
    const registerCall = calls.find(
      ({ path }) => path === "/api/auth/register",
    );
    expect(JSON.parse(registerCall?.body ?? "{}")).toMatchObject({
      email: "ada@example.com",
      username: "ada",
      locale: "fr",
    });
  });

  it("announces an email address already used", async () => {
    respondToRegister(() => jsonResponse({ code: "EMAIL_TAKEN" }, 409));
    await renderAppAt("/register");

    await fillRegister("ada@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cette adresse e-mail est déjà utilisée.",
    );
  });
});

describe("RegisterPage validation errors", () => {
  it("shows a field error next to the field in cause", async () => {
    respondToRegister(() =>
      jsonResponse(
        {
          code: "VALIDATION_ERROR",
          details: [{ field: "email", rule: "EMAIL_INVALID" }],
        },
        400,
      ),
    );
    await renderAppAt("/register");

    await fillRegister("ada@example.com");

    expect(
      await screen.findByLabelText("Adresse e-mail"),
    ).toHaveAccessibleDescription("Adresse e-mail invalide.");
  });
});
