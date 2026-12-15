import { Button, StyleSheet, Text, TextInput, View } from "react-native";

import type { ServerCheckStatus } from "../hooks/useServerSettings";
import { useServerSettings } from "../hooks/useServerSettings";
import { strings } from "../i18n/strings";

const STATUS_MESSAGES: Record<ServerCheckStatus, string | null> = {
  idle: null,
  checking: strings.serverSettings.checking,
  saved: strings.serverSettings.saved,
  invalid: strings.serverSettings.invalid,
  unreachable: strings.serverSettings.unreachable,
};

/** Écran de saisie, de test et de sauvegarde de l'adresse du serveur (M3). */
export function ServerSettingsScreen() {
  const { serverUrl, setServerUrl, status, saveServerUrl } =
    useServerSettings();
  const message = STATUS_MESSAGES[status];
  const isError = status === "invalid" || status === "unreachable";

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {strings.serverSettings.title}
      </Text>
      <TextInput
        accessibilityLabel={strings.serverSettings.inputLabel}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onChangeText={setServerUrl}
        placeholder={strings.serverSettings.placeholder}
        style={styles.input}
        value={serverUrl}
      />
      <Button
        disabled={status === "checking"}
        onPress={() => void saveServerUrl()}
        title={strings.serverSettings.save}
      />
      {message !== null && (
        <Text
          accessibilityLiveRegion="polite"
          role={isError ? "alert" : undefined}
          style={isError ? styles.error : styles.success}
        >
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    gap: 16,
    padding: 24,
    backgroundColor: "#ffffff",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  input: {
    borderWidth: 1,
    borderColor: "#767676",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  error: {
    color: "#b00020",
  },
  success: {
    color: "#1b5e20",
  },
});
