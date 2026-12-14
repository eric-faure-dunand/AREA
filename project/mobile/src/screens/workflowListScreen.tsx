import { StyleSheet, View } from "react-native";

/**
 * Écran protégé : liste des workflows de l'utilisateur.
 * Provisoire et vide : son contenu arrive avec M9.
 */
export function WorkflowListScreen() {
  return <View style={styles.container} testID="workflowListScreen" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
});
