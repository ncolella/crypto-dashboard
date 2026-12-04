# Real-Time Crypto Dashboard

A single-page dashboard that streams live prices for eight USDT pairs from the
Binance public WebSocket API. Prices flash green or red for exactly 300ms when they
move, pairs can be starred to the top of the list (stars survive a reload), and the
UI switches between two brands, ProTrader (dark) and CryptoFun (light), without
reconnecting or resetting anything.

Built with React 18, Redux, Immutable.js and SCSS Modules, bundled with Vite.

## Screenshots

| 375 × 812 | 1440 × 900 |
|---|---|
| ![Mobile, 375 × 812](screenshots/mobile-375x812.png) | ![Desktop, 1440 × 900](screenshots/desktop-1440x900.png) |

## Getting started

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev        # development server on http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview    # serves the build on http://localhost:4173
```

## Running tests

```bash
npm test
```

Unit tests (Vitest) live in `src/reducers.test.js` and cover the pure logic: price
direction, unchanged updates keeping the same reference, starring, theme switching
leaving the rest of the state untouched, and the starred-first ordering.

## Architecture

```
src/
  main.jsx           entry point: store, socket, React root
  config.js          the list of pairs and the list of brands
  reducers.js        actions, reducers and the ordering function (all pure)
  store.js           store creation and persistence of the stars
  socket.js          WebSocket connection and reconnection
  App.jsx            header (brand, connection status, brand picker) and the list
  Row.jsx            one pair: star, symbol, flashing price, 24h change
  theme.scss         reset and one block of CSS variables per brand
  *.module.scss      component styles, using only the CSS variables
```

The Redux state has four slices: `tickers` (Immutable Map of symbol → ticker Map),
`pinned` (Immutable Set of starred symbols), `theme` and `connection` (strings).

- **Live data.** One combined stream carries all eight pairs. `socket.js` is called
  once from `main.jsx`, outside React, and dispatches a plain action per message;
  numbers arrive as strings and are converted once, at that boundary.
- **Connection status.** A new socket sets *Connecting*, `open` sets *Connected*,
  `close` sets *Disconnected – retrying* and schedules a reconnect with exponential
  backoff (1s, 2s, 4s … capped at 30s), reset once data flows again. The last prices stay on screen meanwhile.
- **300ms flash.** The reducer stores whether the last price went `up` or `down`.
  When the price changes, the price cell runs `element.animate()` from the brand's
  up/down colour to transparent over 300ms. The Web Animations API runs it for 300ms
  of animation time, the running flash is cancelled before a new one starts, and
  nothing is left behind when it ends. Since the flash is not tied to a CSS class, moving a row when it is
  starred cannot replay it.
- **Stars.** The `pinned` Set is loaded from `localStorage` as the initial state and
  written back by a store subscriber only when its reference changes.
- **Theme switching.** The brand is a `data-theme` attribute on `<html>` that
  selects a block of CSS variables for the whole page. Changing it updates one string
  in Redux and one attribute in the DOM: the socket lives outside React, the other slices keep their
  references, and nothing is remounted. A new brand is one more CSS block and one
  more entry in `THEMES`.
- **Why Immutable.js.** Updates never mutate, so every "did this change?" check is
  a reference comparison. When Binance repeats an identical ticker, `merge` returns
  the same Map and no component re-renders.

## Tradeoffs

- **Fixed list of pairs.** Eight well-known pairs are enough to show starring and
  ordering; adding search or custom pairs was out of scope.
- **Socket outside React.** Simpler and safe against StrictMode double effects, at
  the cost of a module that talks to the store directly instead of through middleware.
- **Theme not persisted.** Only the stars are required to survive a reload; the app
  always starts on ProTrader.
- **Unit tests only.** The tests cover the reducers, where the rules live. The socket
  and the components are verified manually in the browser.

## Performance considerations

- Binance sends about one message per pair per second (~8 per second in total), so
  no throttling, batching or virtualisation is needed.
- Each row is memoised and selects only its own ticker; thanks to Immutable's
  structural sharing only the row whose data changed re-renders.
- The flash runs on the browser's animation engine with no JavaScript timers, and
  prices use tabular figures so the digits do not shift while updating.

## Future improvements

- Detect stale data (no message for a few seconds) and react to `online`/`offline`.
- Add random jitter to the reconnection backoff.
- Let users search and add more pairs.
- Component tests for the rows and the connection indicator.
