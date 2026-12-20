import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anonymousResponder,
  emptyResponse,
  jsonResponse,
  stubFetch,
} from "../api/testFetch";
import { renderAppAt } from "../testRender";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ConfirmPage", () => {
  it("confirms the account once with the token of the link", async () => {
    const calls = stubFetch((call) =>
      call.path === "/api/auth/confirm"
        ? emptyResponse()
        : anonymousResponder(call),
    );
    await renderAppAt("/confirm#token=abc123");

    expect(await screen.findByText("Votre compte est confirmé.")).toBeVisible();
    const confirmCalls = calls.filter(
      ({ path }) => path === "/api/auth/confirm",
    );
    expect(confirmCalls).toHaveLength(1);
    expect(JSON.parse(confirmCalls[0]?.body ?? "{}")).toEqual({
      token: "abc123",
    });
  });

  it("explains an expired link and offers a new one", async () => {
    stubFetch((call) =>
      call.path === "/api/auth/confirm"
        ? jsonResponse({ code: "TOKEN_EXPIRED" }, 400)
        : anonymousResponder(call),
    );
    await renderAppAt("/confirm#token=old");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ce lien de confirmation a expiré.",
    );
    expect(
      screen.getByRole("button", { name: "Envoyer un nouveau lien" }),
    ).toBeInTheDocument();
  });
});

it.each(["/confirm", "/confirm?token=legacy"])(
  "rejects %s without calling the server",
  async (path) => {
    const calls = stubFetch(anonymousResponder);
    await renderAppAt(path);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ce lien de confirmation n’est pas valide.",
    );
    expect(calls.some(({ path }) => path === "/api/auth/confirm")).toBe(false);
  },
);
