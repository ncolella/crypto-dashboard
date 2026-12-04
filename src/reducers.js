import { combineReducers } from 'redux';
import { Map, Set } from 'immutable';
import { PAIRS } from './config.js';

// Action types are constants so each name is written once: a typo becomes an
// error instead of an action silently ignored. Action creators are plain
// functions returning the object passed to `dispatch`, so every action of a
// type always has the same shape (Redux itself only requires `type`).
const TICKER_RECEIVED = 'TICKER_RECEIVED';
const PIN_TOGGLED = 'PIN_TOGGLED';
const THEME_CHANGED = 'THEME_CHANGED';
const CONNECTION_CHANGED = 'CONNECTION_CHANGED';

export const tickerReceived = (symbol, price, changePercent) => ({
  type: TICKER_RECEIVED,
  symbol,
  price,
  changePercent,
});
export const pinToggled = (symbol) => ({ type: PIN_TOGGLED, symbol });
export const themeChanged = (theme) => ({ type: THEME_CHANGED, theme });
export const connectionChanged = (status) => ({ type: CONNECTION_CHANGED, status });

// Immutable `Map()` creates an empty persistent map: symbol -> ticker Map.
// Every update returns a new map and never touches the old one, so Redux and
// react-redux can detect changes with a plain `===` instead of a deep compare.
function tickers(state = Map(), action) {
  if (action.type !== TICKER_RECEIVED) {
    return state;
  }
  // `get(key, notSetValue)` reads one entry; the second argument is returned
  // when the key is missing, so the first update for a pair starts from an
  // empty Map instead of `undefined`.
  const previous = state.get(action.symbol, Map());
  const previousPrice = previous.get('price');

  // An unchanged price keeps the last direction; the flash is triggered by the
  // price changing, not by the direction, so nothing flashes in that case.
  let direction = previous.get('direction', null);
  if (action.price > previousPrice) direction = 'up';
  if (action.price < previousPrice) direction = 'down';

  // `merge` writes several fields at once and returns a new Map. If every value
  // is equal to the current one it returns the *same* Map, and `set` then
  // returns the same outer Map too. Binance sends an update every second even
  // when the fields we keep (price, change) are unchanged: in that case the state reference stays identical and
  // no component re-renders. A plain object spread would always create a new
  // object and re-render the row for nothing.
  return state.set(
    action.symbol,
    previous.merge({ price: action.price, changePercent: action.changePercent, direction }),
  );
}

// Immutable `Set()` holds the starred symbols. Order does not matter (the
// display order comes from PAIRS), only membership.
function pinned(state = Set(), action) {
  if (action.type !== PIN_TOGGLED) {
    return state;
  }
  // `has` checks membership; `delete` / `add` return a new Set and leave the
  // previous one intact, so the persistence code can tell that the stars
  // changed with a single `!==` check.
  return state.has(action.symbol) ? state.delete(action.symbol) : state.add(action.symbol);
}

function theme(state = 'protrader', action) {
  return action.type === THEME_CHANGED ? action.theme : state;
}

function connection(state = 'connecting', action) {
  return action.type === CONNECTION_CHANGED ? action.status : state;
}

export const reducer = combineReducers({ tickers, pinned, theme, connection });

// Starred pairs first, then the others; both groups keep the PAIRS order.
// `pinnedSymbols` is the Immutable Set from the `pinned` slice; `has` is its
// membership check.
export function orderPairs(pinnedSymbols) {
  return [
    ...PAIRS.filter((pair) => pinnedSymbols.has(pair.symbol)),
    ...PAIRS.filter((pair) => !pinnedSymbols.has(pair.symbol)),
  ];
}
