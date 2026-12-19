const STORAGE_KEY = 'tabOrderState';

/** @type {Promise<void>} */
let writeQueue = Promise.resolve();

/**
 * Serialize state mutations to avoid race conditions across rapid tab events.
 * @param {(state: { order: Record<string, number>, nextRank: number }) => void} updater
 */
function mutateOrderState(updater) {
  writeQueue = writeQueue
    .then(async () => {
      const stored = await chrome.storage.session.get(STORAGE_KEY);
      const state = stored[STORAGE_KEY] || { order: {}, nextRank: 1 };
      updater(state);
      await chrome.storage.session.set({ [STORAGE_KEY]: state });
    })
    .catch(() => {
      // Ignore transient storage errors when the browser is shutting down.
    });
  return writeQueue;
}

/**
 * Seed open-order ranks for already open tabs so existing tabs preserve
 * Chrome's tab ID order while newly opened tabs always rank higher.
 */
async function seedExistingTabs() {
  const tabs = await chrome.tabs.query({});
  await mutateOrderState((state) => {
    let maxRank = state.nextRank - 1;

    for (const tab of tabs) {
      if (typeof tab.id !== 'number' || tab.id < 0) {
        continue;
      }
      const key = String(tab.id);
      if (state.order[key] === undefined) {
        state.order[key] = tab.id;
      }
      if (state.order[key] > maxRank) {
        maxRank = state.order[key];
      }
      if (tab.id > maxRank) {
        maxRank = tab.id;
      }
    }

    state.nextRank = maxRank + 1;
  });
}

chrome.runtime.onInstalled.addListener(() => {
  seedExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
  seedExistingTabs();
});

chrome.tabs.onCreated.addListener((tab) => {
  if (typeof tab.id !== 'number' || tab.id < 0) {
    return;
  }
  const tabId = tab.id;
  mutateOrderState((state) => {
    const rank = Math.max(state.nextRank, tabId);
    state.order[String(tabId)] = rank;
    state.nextRank = rank + 1;
  });
});

// Preserve original open time when Chrome Memory Saver discards/replaces a tab.
chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  mutateOrderState((state) => {
    const oldKey = String(removedTabId);
    const newKey = String(addedTabId);
    const preservedRank = state.order[oldKey] ?? removedTabId;
    state.order[newKey] = preservedRank;
    delete state.order[oldKey];
    if (addedTabId >= state.nextRank) {
      state.nextRank = addedTabId + 1;
    }
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  mutateOrderState((state) => {
    delete state.order[String(tabId)];
  });
});
