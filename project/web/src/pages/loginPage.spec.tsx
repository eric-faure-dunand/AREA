import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anonymousResponder,
  emptyResponse,
  jsonResponse,
  stubFetch,
  TEST_USER,
} from "../api/testFetch";
import { renderAppAt } from "../testRender";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function fillLogin(identifier: string, password: string) {
  await userEvent.type(
    await screen.findByLabelText("Adresse e-mail ou nom d’utilisateur"),
    identifier,
  );
  await userEvent.type(screen.getByLabelText("Mot de passe"), password);
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("LoginPage", () => {
  it("opens the session and goes back home", async () => {
    stubFetch((call) =>
      call.path === "/api/auth/login"
        ? jsonResponse({ user: TEST_USER })
        : anonymousResponder(call),
    );
    await renderAppAt("/login");

    await fillLogin("ada", "correct horse");

    expect(await screen.findByText("Bonjour ada !")).toBeInTheDocument();
    expect(screen.getByText("Connecté en tant que ada")).toBeInTheDocument();
  });

  it("announces wrong credentials", async () => {
    stubFetch((call) =>
      call.path === "/api/auth/login"
        ? jsonResponse({ code: "INVALID_CREDENTIALS" }, 401)
        : anonymousResponder(call),
    );
    await renderAppAt("/login");

    await fillLogin("ada", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Identifiant ou mot de passe incorrect.",
    );
  });
});

describe("LoginPage with an unconfirmed account", () => {
  it("offers to send a new confirmation link", async () => {
    const calls = stubFetch((call) => {
      if (call.path === "/api/auth/login") {
        return jsonResponse({ code: "ACCOUNT_NOT_CONFIRMED" }, 403);
      }
      if (call.path === "/api/auth/confirm/resend") {
        return emptyResponse(202);
      }
      return anonymousResponder(call);
    });
    await renderAppAt("/login");
    await fillLogin("ada@example.com", "correct horse");

    await userEvent.type(
      await screen.findByLabelText("Adresse e-mail"),
      "ada@example.com",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Envoyer un nouveau lien" }),
    );

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(calls.some(({ path }) => path === "/api/auth/confirm/resend")).toBe(
      true,
    );
  });

  it("lists the external providers served by the server", async () => {
    stubFetch(anonymousResponder);
    await renderAppAt("/login");

    expect(
      await screen.findByRole("link", { name: "Continuer avec Google" }),
    ).toHaveAttribute(
      "href",
      "http://localhost:3000/api/auth/oidc/google/start?returnTo=%2F",
    );
  });
});
