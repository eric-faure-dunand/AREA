import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { RootNavigator } from "./components/rootNavigator";
import { SessionProvider } from "./hooks/useSession";

/** Composant racine de l'application mobile. */
export function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
