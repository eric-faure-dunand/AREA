import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { SessionProvider, useSession } from "./useSession";

function wrapper({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}

describe("useSession", () => {
  it("starts signed out, then signs in and out", () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.isSignedIn).toBe(false);

    act(() => {
      result.current.signIn();
    });
    expect(result.current.isSignedIn).toBe(true);

    act(() => {
      result.current.signOut();
    });
    expect(result.current.isSignedIn).toBe(false);
  });

  it("throws when used outside a SessionProvider", () => {
    // Masque l'erreur que React affiche dans la console pour ce cas voulu.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
      // volontairement vide
    });

    expect(() => renderHook(() => useSession())).toThrow(
      "useSession must be used inside a SessionProvider",
    );

    consoleError.mockRestore();
  });
});
