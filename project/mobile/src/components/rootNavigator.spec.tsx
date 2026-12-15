import { fireEvent, render, screen } from "@testing-library/react-native";
import { Pressable } from "react-native";

import { SessionProvider, useSession } from "../hooks/useSession";
import { strings } from "../i18n/strings";
import { RootNavigator } from "./rootNavigator";

// Bouton de test qui déconnecte l'utilisateur, en attendant l'écran réel (M7).
function SignOutTrigger() {
  const { signOut } = useSession();
  return <Pressable onPress={signOut} testID="signOutTrigger" />;
}

function renderNavigator(isInitiallySignedIn: boolean) {
  render(
    <SessionProvider isInitiallySignedIn={isInitiallySignedIn}>
      <SignOutTrigger />
      <RootNavigator />
    </SessionProvider>,
  );
}

describe("RootNavigator", () => {
  it("shows the home screen and no protected screen when signed out", () => {
    renderNavigator(false);

    expect(screen.getByRole("header", { name: "AREA" })).toBeOnTheScreen();
    expect(screen.queryByTestId("workflowListScreen")).not.toBeOnTheScreen();
  });

  it("shows the protected screen when signed in", () => {
    renderNavigator(true);

    expect(screen.getByTestId("workflowListScreen")).toBeOnTheScreen();
    expect(
      screen.queryByRole("header", { name: "AREA" }),
    ).not.toBeOnTheScreen();
  });

  it("leaves the protected screen when the user signs out", () => {
    renderNavigator(true);

    fireEvent.press(screen.getByTestId("signOutTrigger"));

    expect(screen.queryByTestId("workflowListScreen")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "AREA" })).toBeOnTheScreen();
  });

  it("opens the server settings from the home screen", async () => {
    renderNavigator(false);

    fireEvent.press(screen.getByText(strings.home.openServerSettings));

    expect(
      await screen.findByRole("header", {
        name: strings.serverSettings.title,
      }),
    ).toBeOnTheScreen();
  });
});
