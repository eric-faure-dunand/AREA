import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { onSessionExpired } from "../api/apiClient";
import { fetchCurrentUser, logout, type User } from "../api/auth";

export type SessionStatus = "loading" | "anonymous" | "authenticated";

export interface Session {
  status: SessionStatus;
  user: User | null;
  signIn: (user: User) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");

  const signIn = useCallback((signedInUser: User) => {
    setUser(signedInUser);
    setStatus("authenticated");
  }, []);
  const clearSession = useCallback(() => {
    setUser(null);
    setStatus("anonymous");
  }, []);
  const signOut = useCallback(async () => {
    await logout();
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    let isActive = true;
    void fetchCurrentUser().then((result) => {
      if (isActive) {
        if (result.ok) {
          signIn(result.data);
        } else {
          clearSession();
        }
      }
    });
    const unsubscribe = onSessionExpired(clearSession);
    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [signIn, clearSession]);

  const session = useMemo(
    () => ({ status, user, signIn, signOut }),
    [status, user, signIn, signOut],
  );
  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (session === null) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return session;
}
