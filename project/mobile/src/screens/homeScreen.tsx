import { Button, StyleSheet, Text, View } from "react-native";

import { strings } from "../i18n/strings";

// Le nom du produit n'est pas traduit : ce n'est pas un texte d'interface
// (LANG-3). Les textes traduits arrivent avec la mise en place de l'i18n (L3).
const PRODUCT_NAME = "AREA";

interface HomeScreenProps {
  onOpenServerSettings: () => void;
}

/** Écran d'accueil, affiché à un utilisateur non connecté. */
export function HomeScreen({ onOpenServerSettings }: HomeScreenProps) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {PRODUCT_NAME}
      </Text>
      <Button
        onPress={onOpenServerSettings}
        title={strings.home.openServerSettings}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    backgroundColor: "#ffffff",
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
  },
});
