const STORAGE_KEY = "managedTabs";

interface ManagedTab {
  groupId: number;
  groupName: string;
}

type ManagedTabs = Record<string, ManagedTab>;

let mutationQueue: Promise<void> = Promise.resolve();

async function readManagedTabs(): Promise<ManagedTabs> {
  if (!chrome.storage.session) {
    return {};
  }

  const result = await chrome.storage.session.get(STORAGE_KEY);
  return result[STORAGE_KEY] && typeof result[STORAGE_KEY] === "object"
    ? (result[STORAGE_KEY] as ManagedTabs)
    : {};
}

function mutateManagedTabs(
  mutator: (tabs: ManagedTabs) => void,
): Promise<void> {
  mutationQueue = mutationQueue
    .catch(() => undefined)
    .then(async () => {
      if (!chrome.storage.session) return;
      const tabs = await readManagedTabs();
      mutator(tabs);
      await chrome.storage.session.set({ [STORAGE_KEY]: tabs });
    });

  return mutationQueue;
}

export async function getManagedTab(
  tabId: number,
): Promise<ManagedTab | undefined> {
  await mutationQueue.catch(() => undefined);
  return (await readManagedTabs())[String(tabId)];
}

export function rememberManagedTab(
  tabId: number,
  value: ManagedTab,
): Promise<void> {
  return mutateManagedTabs((tabs) => {
    tabs[String(tabId)] = value;
  });
}

export function forgetManagedTab(tabId: number): Promise<void> {
  return mutateManagedTabs((tabs) => {
    delete tabs[String(tabId)];
  });
}
