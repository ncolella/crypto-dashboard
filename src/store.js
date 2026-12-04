import { legacy_createStore } from 'redux';
import { Set } from 'immutable';
import { reducer } from './reducers.js';
import { PAIRS } from './config.js';

const STORAGE_KEY = 'pinnedPairs';

// Reads the starred pairs saved by a previous visit. Anything unexpected
// (corrupted JSON, blocked storage, unknown symbols) falls back to no stars.
function loadPinned() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) {
      return Set();
    }
    const known = saved.filter((symbol) => PAIRS.some((pair) => pair.symbol === symbol));
    // `Set(array)` builds an Immutable Set from a plain array, which is the
    // type the `pinned` reducer works with.
    return Set(known);
  } catch {
    return Set();
  }
}

// `legacy_createStore` is Redux's `createStore` without the deprecation hint
// that nudges towards Redux Toolkit. The saved stars are the initial state of
// the `pinned` slice, so the reducers stay free of side effects.
export const store = legacy_createStore(reducer, { pinned: loadPinned() });

let savedPinned = store.getState().pinned;

store.subscribe(() => {
  const { pinned } = store.getState();
  // Immutable collections are never modified in place: if the stars changed,
  // `pinned` is a different object. A reference check is enough to skip the
  // write on the ~8 ticker updates per second that do not touch the stars.
  if (pinned === savedPinned) {
    return;
  }
  savedPinned = pinned;
  try {
    // `toArray()` converts the Immutable Set into a plain array that
    // JSON.stringify can serialise.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pinned.toArray()));
  } catch {
    // Storage can be unavailable (e.g. blocked by the browser): the stars
    // still work for this session, they just won't survive a reload.
  }
});
