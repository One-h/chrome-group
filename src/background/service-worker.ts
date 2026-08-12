import { routeCurrentWindow, routeTab } from "./router";
import { initializeStorage } from "./storage";
import type { RuntimeMessage, RuntimeStatus } from "../shared/types";
import { getRoutingState, invalidateRoutingState } from "./config-cache";
import { forgetManagedTab } from "./managed-tabs";

const routeTimers = new Map<number, ReturnType<typeof setTimeout>>();

async function scheduleRoute(
  tabId: number,
  tab?: chrome.tabs.Tab,
): Promise<void> {
  const { settings } = await getRoutingState();
  const existingTimer = routeTimers.get(tabId);

  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  if (!settings.enabled) {
    routeTimers.delete(tabId);
    return;
  }

  const timer = setTimeout(
    () => {
      routeTimers.delete(tabId);
      void routeTab(tabId, tab);
    },
    Math.max(0, settings.debounceMs),
  );

  routeTimers.set(tabId, timer);
}

async function getStatus(): Promise<RuntimeStatus> {
  const { settings, rules } = await getRoutingState();

  return {
    enabled: settings.enabled,
    ruleCount: rules.length,
  };
}

chrome.runtime.onInstalled.addListener(() => {
  void initializeStorage();
});

void initializeStorage();

chrome.tabs.onCreated.addListener((tab) => {
  if (typeof tab.id === "number") {
    void scheduleRoute(tab.id, tab);
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    void scheduleRoute(tabId, tab);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  const timer = routeTimers.get(tabId);
  if (timer) {
    clearTimeout(timer);
    routeTimers.delete(tabId);
  }
  void forgetManagedTab(tabId);
});

chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName === "local") {
    invalidateRoutingState();
  }
});

chrome.runtime.onMessage.addListener(
  (message: RuntimeMessage, _sender, sendResponse) => {
    if (message.type === "ROUTE_CURRENT_WINDOW") {
      void routeCurrentWindow()
        .then(() => getStatus())
        .then((status) => sendResponse({ ok: true, status }))
        .catch((error) => {
          console.warn(
            "[Auto Tab Router] Failed to handle route request",
            error,
          );
          sendResponse({ ok: false, error: String(error) });
        });
      return true;
    }

    if (message.type === "GET_STATUS") {
      void getStatus()
        .then((status) => sendResponse({ ok: true, status }))
        .catch((error) => {
          console.warn("[Auto Tab Router] Failed to get status", error);
          sendResponse({ ok: false, error: String(error) });
        });
      return true;
    }

    return false;
  },
);
