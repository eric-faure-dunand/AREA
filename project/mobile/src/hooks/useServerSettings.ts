import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import { checkServer } from "../api/checkServer";
import { isValidServerUrl, normalizeServerUrl } from "../api/serverUrl";

// L'adresse du serveur n'est pas un secret : le stockage simple de l'appareil
// suffit (le jeton de session, lui, ira dans le stockage sécurisé, SEC-10).
export const SERVER_URL_STORAGE_KEY = "serverUrl";

export type ServerCheckStatus =
  "idle" | "checking" | "saved" | "invalid" | "unreachable";

/** État et actions de l'écran de configuration du serveur. */
export function useServerSettings() {
  const [serverUrl, setServerUrl] = useState("");
  const [status, setStatus] = useState<ServerCheckStatus>("idle");

  useEffect(() => {
    void AsyncStorage.getItem(SERVER_URL_STORAGE_KEY).then((savedUrl) => {
      if (savedUrl !== null) {
        setServerUrl(savedUrl);
      }
    });
  }, []);

  async function saveServerUrl() {
    if (!isValidServerUrl(serverUrl)) {
      setStatus("invalid");
      return;
    }
    const normalizedUrl = normalizeServerUrl(serverUrl);
    setStatus("checking");
    const isReachable = await checkServer(normalizedUrl);
    if (!isReachable) {
      setStatus("unreachable");
      return;
    }
    await AsyncStorage.setItem(SERVER_URL_STORAGE_KEY, normalizedUrl);
    setServerUrl(normalizedUrl);
    setStatus("saved");
  }

  return { serverUrl, setServerUrl, status, saveServerUrl };
}
