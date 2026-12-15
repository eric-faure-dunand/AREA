import { useEffect, useState } from "react";
import { fetchProviders, type Provider } from "../api/auth";

export function useProviders(): Provider[] {
  const [providers, setProviders] = useState<Provider[]>([]);

  useEffect(() => {
    let isActive = true;
    void fetchProviders().then((result) => {
      if (isActive && result.ok) {
        setProviders(result.data);
      }
    });
    return () => {
      isActive = false;
    };
  }, []);

  return providers;
}
