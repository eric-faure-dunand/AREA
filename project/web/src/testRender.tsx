import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppShell } from "./app";
import { SessionProvider } from "./hooks/useSession";
import { changeLanguage, initI18n } from "./i18n/i18n";

export async function renderAppAt(route: string) {
  await initI18n();
  await changeLanguage("fr");
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppShell />
      </MemoryRouter>
    </SessionProvider>,
  );
}
