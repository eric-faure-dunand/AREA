// Tests unitaires du composant, avec un fetch remplacé : aucun serveur n'est lancé.
import { cleanup, render, screen } from "@testing-library/vue";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import catalogue from "../../shared/about.json";
import App from "./App.vue";
import { i18n } from "./i18n";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const renderApp = () => render(App, { global: { plugins: [i18n] } });

beforeEach(() => {
  i18n.global.locale.value = "fr";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) =>
      request.url.endsWith("/about.json")
        ? json(catalogue)
        : json({ code: "EMAIL_TAKEN", message: "email already used" }, 409),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("affiche les services renvoyés par le serveur", async () => {
  renderApp();
  for (const service of catalogue.services) {
    expect(await screen.findByRole("heading", { name: service.name })).toBeTruthy();
  }
});

test("affiche une description HTML comme du texte", async () => {
  const { container } = renderApp();
  expect(await screen.findByText('<img src=x onerror="window.__xss = true">')).toBeTruthy();
  expect(container.querySelector("img")).toBeNull();
});

test("change la langue des libellés et de la page", async () => {
  renderApp();
  await userEvent.selectOptions(screen.getByLabelText("Langue"), "en");
  expect(await screen.findByRole("heading", { name: "Create an account" })).toBeTruthy();
  expect(document.documentElement.lang).toBe("en");
});

test("affiche l'erreur EMAIL_TAKEN déclarée dans le contrat", async () => {
  renderApp();
  await userEvent.type(screen.getByLabelText("Adresse e-mail"), "taken@example.com");
  await userEvent.type(screen.getByLabelText(/Mot de passe/), "12345678");
  await userEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Cette adresse e-mail est déjà utilisée.");
});
