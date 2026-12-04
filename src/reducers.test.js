import { describe, it, expect } from 'vitest';
import { Set } from 'immutable';
import {
  reducer,
  tickerReceived,
  pinToggled,
  themeChanged,
  connectionChanged,
  orderPairs,
} from './reducers.js';

function stateAfter(...actions) {
  return actions.reduce(reducer, reducer(undefined, { type: '@@INIT' }));
}

describe('tickers', () => {
  it('has no direction on the first tick, then follows the price up and down', () => {
    const first = stateAfter(tickerReceived('BTCUSDT', 100, 1));
    expect(first.tickers.get('BTCUSDT').get('direction')).toBe(null);
    const up = reducer(first, tickerReceived('BTCUSDT', 101, 1));
    expect(up.tickers.get('BTCUSDT').get('direction')).toBe('up');
    const down = reducer(up, tickerReceived('BTCUSDT', 99, 1));
    expect(down.tickers.get('BTCUSDT').get('direction')).toBe('down');
  });

  it('keeps the same reference when an identical update arrives', () => {
    const before = stateAfter(tickerReceived('BTCUSDT', 100, 1), tickerReceived('BTCUSDT', 101, 1));
    const after = reducer(before, tickerReceived('BTCUSDT', 101, 1));
    expect(after.tickers).toBe(before.tickers);
  });
});

describe('pinned', () => {
  it('adds a symbol and removes it on the second toggle', () => {
    const once = stateAfter(pinToggled('ETHUSDT'));
    expect(once.pinned.has('ETHUSDT')).toBe(true);
    const twice = reducer(once, pinToggled('ETHUSDT'));
    expect(twice.pinned.has('ETHUSDT')).toBe(false);
  });
});

describe('theme', () => {
  it('changes only the theme and leaves the rest of the state untouched', () => {
    const before = stateAfter(
      tickerReceived('BTCUSDT', 100, 1),
      pinToggled('SOLUSDT'),
      connectionChanged('connected'),
    );
    const after = reducer(before, themeChanged('cryptofun'));
    expect(after.theme).toBe('cryptofun');
    expect(after.tickers).toBe(before.tickers);
    expect(after.pinned).toBe(before.pinned);
    expect(after.connection).toBe(before.connection);
  });
});

describe('orderPairs', () => {
  it('puts pinned pairs first, each group in the fixed list order', () => {
    const symbols = orderPairs(Set(['LTCUSDT', 'ETHUSDT'])).map((pair) => pair.symbol);
    expect(symbols).toEqual([
      'ETHUSDT', 'LTCUSDT',
      'BTCUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT',
    ]);
  });
});
