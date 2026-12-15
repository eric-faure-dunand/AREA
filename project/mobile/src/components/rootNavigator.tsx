import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useSession } from "../hooks/useSession";
import { HomeScreen } from "../screens/homeScreen";
import { ServerSettingsScreen } from "../screens/serverSettingsScreen";
import { WorkflowListScreen } from "../screens/workflowListScreen";

/** Routes de l'application ; aucune ne prend de paramètre pour l'instant. */
export type RootStackParamList = Record<
  "Home" | "ServerSettings" | "WorkflowList",
  undefined
>;

const Stack = createNativeStackNavigator<RootStackParamList>();

// Relie l'accueil à la navigation : l'écran lui-même ne dépend pas de la
// bibliothèque de navigation, ce qui le garde simple à tester.
function HomeRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "Home">) {
  return (
    <HomeScreen
      onOpenServerSettings={() => {
        navigation.navigate("ServerSettings");
      }}
    />
  );
}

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
          <>
            <Stack.Screen name="Home" component={HomeRoute} />
            <Stack.Screen
              name="ServerSettings"
              component={ServerSettingsScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
