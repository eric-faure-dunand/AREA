import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useSession } from "../hooks/useSession";
import { HomeScreen } from "../screens/homeScreen";
import { WorkflowListScreen } from "../screens/workflowListScreen";

/** Routes de l'application ; aucune ne prend de paramètre pour l'instant. */
export type RootStackParamList = Record<"Home" | "WorkflowList", undefined>;

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Choisit les écrans selon l'état de session. Les écrans protégés ne sont
 * déclarés que pour un utilisateur connecté : sans session, ils n'existent pas
 * et aucune navigation ne peut les ouvrir.
 * Les en-têtes sont masqués : leurs titres seraient du texte en dur (LANG-3)
 * tant que l'i18n (L3) n'est pas en place.
 */
export function RootNavigator() {
  const { isSignedIn } = useSession();

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isSignedIn ? (
          <Stack.Screen name="WorkflowList" component={WorkflowListScreen} />
        ) : (
          <Stack.Screen name="Home" component={HomeScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
