import { useTranslation } from "react-i18next";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router";
import { Button } from "./components/button";
import { LanguageSelect } from "./components/languageSelect";
import { SessionProvider, useSession } from "./hooks/useSession";
import { AuthCallbackPage } from "./pages/authCallbackPage";
import { ConfirmPage } from "./pages/confirmPage";
import { HomePage } from "./pages/homePage";
import { LoginPage } from "./pages/loginPage";
import { RegisterPage } from "./pages/registerPage";

function SessionMenu() {
  const { t } = useTranslation();
  const { status, user, signOut } = useSession();

  if (status !== "authenticated" || user === null) {
    return null;
  }
  return (
    <div className="session-menu">
      <span>{t("session.signedInAs", { username: user.username })}</span>
      <Button variant="secondary" onClick={() => void signOut()}>
        {t("session.signOut")}
      </Button>
    </div>
  );
}

export function AppShell() {
  const { t } = useTranslation();

  return (
    <>
      <header className="app-header">
        <Link to="/" className="app-name">
          {t("app.name")}
        </Link>
        <LanguageSelect />
        <SessionMenu />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/confirm" element={<ConfirmPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

export function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </SessionProvider>
  );
}
