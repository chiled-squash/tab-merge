import { planTabDeduplication } from './dedupe.js';

const STORAGE_KEY = 'tabOrderState';
const MERGE_ICON_PATH =
  'M17 20.41 18.41 19 15 15.59 13.59 17 17 20.41zM7.5 8H11v5.59L5.59 19 7 20.41l6-6V8h3.5L12 3.5 7.5 8z';
const CHECK_ICON_PATH =
  'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z';

const mergeBtn = document.getElementById('mergeBtn');
const btnIcon = document.getElementById('btnIcon');
const btnLabel = document.getElementById('btnLabel');

/** @type {number | null} */
let resetTimer = null;
let isMerging = false;

/**
 * Create a Material Design 3 radial ripple originating from the click point.
 * @param {MouseEvent} event
 */
function spawnRipple(event) {
  const rect = mergeBtn.getBoundingClientRect();
  const diameter = Math.max(rect.width, rect.height) * 2;
  const radius = diameter / 2;

  const isKeyboardClick = event.clientX === 0 && event.clientY === 0;
  const x = isKeyboardClick ? rect.width / 2 : event.clientX - rect.left;
  const y = isKeyboardClick ? rect.height / 2 : event.clientY - rect.top;

  const ripple = document.createElement('span');
  ripple.className = 'md3-ripple';
  ripple.style.width = `${diameter}px`;
  ripple.style.height = `${diameter}px`;
  ripple.style.left = `${x - radius}px`;
  ripple.style.top = `${y - radius}px`;

  mergeBtn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

/**
 * Update button icon, label, and MD3 tonal state.
 * @param {'idle' | 'merged' | 'clean'} state
 * @param {string} text
 */
function setButtonState(state, text) {
  mergeBtn.classList.remove('is-merged', 'is-clean');
  const pathEl = btnIcon.querySelector('path');

  if (state === 'merged') {
    mergeBtn.classList.add('is-merged');
    pathEl.setAttribute('d', CHECK_ICON_PATH);
  } else if (state === 'clean') {
    mergeBtn.classList.add('is-clean');
    pathEl.setAttribute('d', CHECK_ICON_PATH);
  } else {
    pathEl.setAttribute('d', MERGE_ICON_PATH);
  }

  btnLabel.textContent = text;
}

async function handleMergeClick(event) {
  spawnRipple(event);

  if (isMerging) {
    return;
  }
  isMerging = true;

  if (resetTimer !== null) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }

  try {
    const [tabs, stored] = await Promise.all([
      chrome.tabs.query({ currentWindow: true }),
      chrome.storage.session.get(STORAGE_KEY).catch(() => ({})),
    ]);

    const tabOrderMap = stored[STORAGE_KEY]?.order || {};
    const { toCloseIds, activeTabReplacementId } = planTabDeduplication(tabs, tabOrderMap);

    if (toCloseIds.length > 0) {
      if (activeTabReplacementId !== null) {
        await chrome.tabs.update(activeTabReplacementId, { active: true }).catch(() => {});
      }
      await chrome.tabs.remove(toCloseIds);
      setButtonState('merged', `已清理 ${toCloseIds.length} 个重复`);
    } else {
      setButtonState('clean', '没有重复标签页');
    }
  } catch (err) {
    console.error('Failed to merge duplicate tabs:', err);
    setButtonState('clean', '操作失败，请重试');
  } finally {
    isMerging = false;
    resetTimer = window.setTimeout(() => {
      setButtonState('idle', '合并重复标签页');
      resetTimer = null;
    }, 1800);
  }
}

mergeBtn.addEventListener('click', handleMergeClick);
