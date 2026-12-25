import { routeCurrentWindow, routeTab } from "./router";
import { initializeStorage } from "./storage";
import type { RuntimeMessage, RuntimeStatus } from "../shared/types";
import { getRoutingState, invalidateRoutingState } from "./config-cache";
import { forgetManagedTab } from "./managed-tabs";

const routeTimers = new Map<number, ReturnType<typeof setTimeout>>();

async function scheduleRoute(tabId: number): Promise<void> {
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
      void routeTab(tabId);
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
    void scheduleRoute(tab.id);
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    void scheduleRoute(tabId);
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

chrome.commands.onCommand.addListener((command) => {
  if (command === "organize-window")
    void routeCurrentWindow().catch((error) =>
      console.warn("[Auto Tab Router] Shortcut failed", error),
    );
});

chrome.runtime.onMessage.addListener(
  (message: RuntimeMessage, _sender, sendResponse) => {
    if (message.type === "ROUTE_TAB") {
      invalidateRoutingState();
      void routeTab(message.tabId, undefined, undefined, { force: true })
        .then((result) =>
          sendResponse({ ok: !!result && result !== "ungrouped" }),
        )
        .catch(() => sendResponse({ ok: false }));
      return true;
    }
    if (
      message.type === "ROUTE_CURRENT_WINDOW" ||
      message.type === "ROUTE_ALL_WINDOWS"
    ) {
      void routeCurrentWindow(message.type === "ROUTE_ALL_WINDOWS")
        .then((counts) => sendResponse({ ok: true, ...counts }))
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
