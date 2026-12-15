import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

/** État de session partagé par toute l'application. */
export interface Session {
  isSignedIn: boolean;
  signIn: () => void;
  signOut: () => void;
}

interface SessionProviderProps {
  children: ReactNode;
  isInitiallySignedIn?: boolean;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Fournit l'état de session aux écrans.
 * Session simulée en mémoire : la vraie connexion et le stockage sécurisé du
 * jeton arrivent avec M7 (SEC-10).
 */
export function SessionProvider({
  children,
  isInitiallySignedIn = false,
}: SessionProviderProps) {
  const [isSignedIn, setIsSignedIn] = useState(isInitiallySignedIn);
  const session = useMemo<Session>(
    () => ({
      isSignedIn,
      signIn: () => {
        setIsSignedIn(true);
      },
      signOut: () => {
        setIsSignedIn(false);
      },
    }),
    [isSignedIn],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}

/** Donne l'état de session ; doit être appelé sous un SessionProvider. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (session === null) {
    throw new Error("useSession must be used inside a SessionProvider");
  }
  return session;
}
