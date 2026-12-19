/**
 * Normalize a tab URL for deduplication.
 * Keeps only protocol + host + pathname, ignoring `?query` parameters and `#hash` fragments.
 *
 * @param {string | undefined | null} rawUrl
 * @returns {string | null}
 */
export function normalizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const hasAuthority = trimmed.toLowerCase().startsWith(`${parsed.protocol}//`);
    if (hasAuthority) {
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    }
    return `${parsed.protocol}${parsed.pathname}`;
  } catch {
    const stripped = trimmed.split(/[?#]/, 1)[0];
    return stripped || null;
  }
}

/**
 * Resolve the monotonic open-order rank of a tab.
 * Higher values mean the tab was opened more recently.
 *
 * @param {{ id?: number, index?: number }} tab
 * @param {Record<string, number>} tabOrderMap
 * @returns {number}
 */
function getTabOpenRank(tab, tabOrderMap) {
  if (tabOrderMap && tab.id !== undefined) {
    const tracked = tabOrderMap[String(tab.id)];
    if (typeof tracked === 'number' && Number.isFinite(tracked)) {
      return tracked;
    }
  }
  return typeof tab.id === 'number' ? tab.id : -1;
}

/**
 * Return true if candidateTab was opened more recently than currentTab.
 *
 * @param {{ id?: number, index?: number }} candidateTab
 * @param {{ id?: number, index?: number }} currentTab
 * @param {Record<string, number>} tabOrderMap
 * @returns {boolean}
 */
function isNewerTab(candidateTab, currentTab, tabOrderMap) {
  const candidateRank = getTabOpenRank(candidateTab, tabOrderMap);
  const currentRank = getTabOpenRank(currentTab, tabOrderMap);

  if (candidateRank !== currentRank) {
    return candidateRank > currentRank;
  }

  const candidateIndex = typeof candidateTab.index === 'number' ? candidateTab.index : -1;
  const currentIndex = typeof currentTab.index === 'number' ? currentTab.index : -1;
  if (candidateIndex !== currentIndex) {
    return candidateIndex > currentIndex;
  }

  return (candidateTab.id ?? -1) > (currentTab.id ?? -1);
}

/**
 * Compute which tabs in the given list should be closed as earlier duplicates.
 * For tabs sharing the same normalized URL, only the most recently opened tab is kept.
 *
 * @param {Array<{ id?: number, url?: string, pendingUrl?: string, active?: boolean, index?: number }>} tabs
 * @param {Record<string, number>} [tabOrderMap={}]
 * @returns {{ toCloseIds: number[], activeTabReplacementId: number | null }}
 */
export function planTabDeduplication(tabs, tabOrderMap = {}) {
  /** @type {Map<string, typeof tabs[number]>} */
  const newestByUrl = new Map();
  /** @type {number[]} */
  const toCloseIds = [];
  /** @type {string | null} */
  let closedActiveTabUrl = null;

  for (const tab of tabs) {
    if (typeof tab.id !== 'number' || tab.id < 0) {
      continue;
    }

    const key = normalizeUrl(tab.url || tab.pendingUrl);
    if (!key) {
      continue;
    }

    const existing = newestByUrl.get(key);
    if (!existing) {
      newestByUrl.set(key, tab);
      continue;
    }

    if (isNewerTab(tab, existing, tabOrderMap)) {
      toCloseIds.push(existing.id);
      if (existing.active) {
        closedActiveTabUrl = key;
      }
      newestByUrl.set(key, tab);
    } else {
      toCloseIds.push(tab.id);
      if (tab.active) {
        closedActiveTabUrl = key;
      }
    }
  }

  let activeTabReplacementId = null;
  if (closedActiveTabUrl) {
    const kept = newestByUrl.get(closedActiveTabUrl);
    if (kept && typeof kept.id === 'number') {
      activeTabReplacementId = kept.id;
    }
  }

  return { toCloseIds, activeTabReplacementId };
}
