import { routeCurrentWindow, routeTab } from "./router";
import { getRules, getSettings, initializeStorage } from "./storage";
import type { RuntimeMessage, RuntimeStatus } from "../shared/types";

const routeTimers = new Map<number, ReturnType<typeof setTimeout>>();

async function scheduleRoute(tabId: number, tab?: chrome.tabs.Tab): Promise<void> {
  const settings = await getSettings();
  const existingTimer = routeTimers.get(tabId);

  if (existingTimer) {
    clearTimeout(existingTimer);
  }

  const timer = setTimeout(() => {
    routeTimers.delete(tabId);
    void routeTab(tabId, tab);
  }, Math.max(0, settings.debounceMs));

  routeTimers.set(tabId, timer);
}

async function getStatus(): Promise<RuntimeStatus> {
  const [settings, rules] = await Promise.all([getSettings(), getRules()]);

  return {
    enabled: settings.enabled,
    ruleCount: rules.length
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
  if (changeInfo.status === "complete" || changeInfo.url) {
    void scheduleRoute(tabId, tab);
  }
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  void scheduleRoute(activeInfo.tabId);
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type === "ROUTE_CURRENT_WINDOW") {
    void routeCurrentWindow()
      .then(() => getStatus())
      .then((status) => sendResponse({ ok: true, status }))
      .catch((error) => {
        console.warn("[Auto Tab Router] Failed to handle route request", error);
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
});
