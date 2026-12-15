import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anonymousResponder,
  jsonResponse,
  stubFetch,
  TEST_USER,
} from "../api/testFetch";
import { renderAppAt } from "../testRender";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AuthCallbackPage", () => {
  it("opens the session returned by the provider", async () => {
    stubFetch((call) =>
      call.path === "/api/me"
        ? jsonResponse(TEST_USER)
        : anonymousResponder(call),
    );
    await renderAppAt("/auth/callback?status=ok&returnTo=%2F");

    expect(await screen.findByText("Bonjour ada !")).toBeInTheDocument();
  });

  it("explains why the provider login was refused", async () => {
    stubFetch(anonymousResponder);
    await renderAppAt("/auth/callback?error=ACCOUNT_EXISTS_WITH_EMAIL");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Un compte existe déjà avec cette adresse e-mail.",
    );
    expect(
      screen.getByRole("link", { name: "Retour à la connexion" }),
    ).toHaveAttribute("href", "/login");
  });
});
