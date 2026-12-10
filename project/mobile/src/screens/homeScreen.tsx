import { StyleSheet, Text, View } from "react-native";

// Le nom du produit n'est pas traduit : ce n'est pas un texte d'interface
// (LANG-3). Les textes traduits arrivent avec la mise en place de l'i18n (L3).
const PRODUCT_NAME = "AREA";

/** Écran d'accueil provisoire, remplacé par la navigation (M5). */
export function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {PRODUCT_NAME}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
  },
});
