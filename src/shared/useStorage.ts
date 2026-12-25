import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS } from "./constants";
import { getStorageState, saveStorageState } from "./storage";
import type { StorageSchema } from "./types";

// Serialize read-modify-write operations across the popup and open options tabs.
export function updateStorage(change: (state: StorageSchema) => StorageSchema) {
  return navigator.locks.request("routing-config", async () => {
    const current = await getStorageState();
    const next = change(current);
    await saveStorageState(next);
  });
}

export function useStorage() {
  const [state, setState] = useState<StorageSchema>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let generation = 0;
    function refresh() {
      const id = ++generation;
      void getStorageState()
        .then((value) => {
          if (id === generation) {
            setState(value);
            setFailed(false);
          }
        })
        .catch(() => {
          if (id === generation) setFailed(true);
        });
    }
    function changed(_: unknown, area: string) {
      if (area === "local") refresh();
    }
    refresh();
    globalThis.chrome?.storage?.onChanged.addListener(changed);
    return () => {
      generation++;
      globalThis.chrome?.storage?.onChanged.removeListener(changed);
    };
  }, []);
  const { locale, theme } = state?.settings ?? DEFAULT_SETTINGS;
  useEffect(() => {
    document.documentElement.lang = locale;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function applyTheme() {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    }
    applyTheme();
    if (theme !== "system") return;
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [locale, theme]);
  return { state, failed, locale };
}
