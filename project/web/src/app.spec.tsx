import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  anonymousResponder,
  emptyResponse,
  jsonResponse,
  stubFetch,
  TEST_USER,
} from "./api/testFetch";
import { renderAppAt } from "./testRender";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AppShell", () => {
  it("invites an anonymous visitor to sign in", async () => {
    stubFetch(anonymousResponder);
    await renderAppAt("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Accueil" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Se connecter" }),
    ).toHaveAttribute("href", "/login");
    expect(document.title).toBe("Accueil · AREA");
  });

  it("closes the session when the user signs out", async () => {
    const calls = stubFetch((call) => {
      if (call.path === "/api/me") {
        return jsonResponse(TEST_USER);
      }
      return call.path === "/api/auth/logout"
        ? emptyResponse()
        : anonymousResponder(call);
    });
    await renderAppAt("/");

    await userEvent.click(
      await screen.findByRole("button", { name: "Se déconnecter" }),
    );

    expect(
      await screen.findByRole("link", { name: "Se connecter" }),
    ).toBeInTheDocument();
    expect(calls.some(({ path }) => path === "/api/auth/logout")).toBe(true);
  });
});
