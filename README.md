# Real-Time Crypto Dashboard

A single-page dashboard that streams live prices for eight USDT pairs from the
Binance public WebSocket API. Prices flash green or red for exactly 300ms when they
move, pairs can be starred to the top of the list (stars survive a reload), and the
UI switches between two brands, ProTrader (dark) and CryptoFun (light), without
reconnecting or resetting anything.

Built with React 18, Redux, redux-saga, Immutable.js and SCSS Modules, bundled with Vite.

## Screenshots

| 375 × 812 | 1440 × 900 |
|---|---|
| ![Mobile, 375 × 812](screenshots/mobile-375x812.png) | ![Desktop, 1440 × 900](screenshots/desktop-1440x900.png) |

Taken at 2× pixel density (Retina), so the files are 750 × 1624 and 2880 × 1800.

## Getting started

Requires Node.js 22.12+.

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

Unit tests (Vitest) live next to the code they test:

- `src/reducers.test.js` covers the pure logic: price direction, unchanged updates
  keeping the same reference, starring, theme switching leaving the rest of the
  state untouched, and the starred-first ordering.
- `src/sagas.test.js` covers the two sagas. The reconnection backoff is checked by
  stepping `socketSaga` by hand and comparing each effect it yields (1s after the
  first close, 2s after the second), with a fake `WebSocket` and no network. The
  saving of the stars runs `persistPinsSaga` on a real store with a fake
  `localStorage`, so it also checks that the saga reads the stars after the reducer.

## Architecture

```
src/
  main.jsx           entry point: store, sagas, React root
  config.js          the list of pairs and the list of brands
  reducers.js        actions, reducers and the ordering function (all pure)
  store.js           store creation, saga middleware, loading of the stars
  sagas.js           side effects: WebSocket with reconnection, saving the stars
  App.jsx            header (brand, connection status, brand picker) and the list
  Row.jsx            one pair: star, symbol, flashing price, 24h change
  theme.scss         reset and one block of CSS variables per brand
  *.module.scss      component styles, using only the CSS variables
```

The Redux state has four slices: `tickers` (Immutable Map of symbol → ticker Map),
`pinned` (Immutable Set of starred symbols), `theme` and `connection` (strings).
The only middleware is redux-saga: the network and storage side effects live in
`sagas.js`, so the reducers stay pure and no component touches the socket or
`localStorage`.

- **Live data.** One combined stream carries all eight pairs. `socketSaga` is started
  once from `main.jsx`, outside React. An `eventChannel` with an expanding buffer
  turns the socket callbacks into a queue the saga reads with `take`, and the saga
  `put`s a plain action per ticker message; numbers arrive as strings and are
  converted once, at that boundary.
- **Connection status.** A new socket sets *Connecting*, `open` sets *Connected*,
  `close` sets *Disconnected / Retrying*, closes the channel and waits with `delay`
  before opening a new socket: exponential backoff (1s, 2s, 4s … capped at 30s),
  reset once data flows again. The last prices stay on screen meanwhile.
- **300ms flash.** The reducer stores whether the last price went `up` or `down`.
  When the price changes, the price cell runs `element.animate()` from the brand's
  up/down colour to transparent over 300ms. The Web Animations API runs it for 300ms
  of animation time, the running flash is cancelled before a new one starts, and
  nothing is left behind when it ends. Since the flash is not tied to a CSS class, moving a row when it is
  starred cannot replay it.
- **Stars.** The `pinned` Set is loaded from `localStorage` as the initial state and
  written back by `persistPinsSaga`, which wakes up only on star toggles
  (`takeEvery`), never on ticker updates.
- **Theme switching.** The brand is a `data-theme` attribute on `<html>` that
  selects a block of CSS variables for the whole page. Changing it updates one string
  in Redux and one attribute in the DOM: the socket lives in a saga outside React, the other slices keep their
  references, and nothing is remounted. A new brand is one more CSS block and one
  more entry in `THEMES`.
- **Why Immutable.js.** Updates never mutate, so every "did this change?" check is
  a reference comparison. When Binance repeats an identical ticker, `merge` returns
  the same Map and no component re-renders.

## Tradeoffs

- **Fixed list of pairs.** Eight well-known pairs are enough to show starring and
  ordering; adding search or custom pairs was out of scope.
- **Side effects in redux-saga.** The socket and the saving of the stars run as
  sagas started once outside React, so StrictMode double effects cannot open a
  second connection, and every effect goes through the store as a plain action. The
  cost is one more dependency and generator functions, which take longer to read
  than a plain callback; the previous callback version is kept, commented out, at
  the bottom of `sagas.js` and `store.js` for comparison.
- **Theme not persisted.** Only the stars are required to survive a reload; the app
  always starts on ProTrader.
- **Unit tests only.** The tests cover the reducers, where the rules live, and the
  sagas, with a fake socket and a fake `localStorage`. The real Binance connection
  and the components are verified manually in the browser.

## Performance considerations

- Binance sends about one message per pair per second (~8 per second in total), so
  no throttling, batching or virtualisation is needed.
- Each row is memoised and selects only its own ticker; thanks to Immutable's
  structural sharing only the row whose data changed re-renders.
- The flash runs on the browser's animation engine with no JavaScript timers, and
  prices use tabular figures so the digits do not shift while updating.

## Future improvements

Ordered by how much they would help, most useful first.

- **Detect frozen prices.** The status changes only when the browser fires
  `close`, and after a silent network drop (a laptop waking from sleep, a switch
  between Wi-Fi networks) that can take minutes: the header keeps saying
  *Connected* while every price is frozen. `socketSaga` could wait for the next
  message with a timeout (`race` between `take` and `delay`); with about eight
  messages per second, a 10-second gap means the connection is dead, so the saga
  leaves its loop and the existing backoff reconnects. Listening to the
  browser's `offline` and `online` events would also show the drop at once and
  reconnect as soon as the network is back, instead of waiting for the next
  backoff step (up to 30s).
- **Explain when Binance cannot be reached.** `socketSaga` retries forever and the
  only feedback is *Disconnected / Retrying* above a list of dashes, so a user
  behind a firewall that blocks port 9443, or in a country where binance.com is
  not available, never learns why. After a few failed attempts the status could
  say that the price feed is unreachable, and the socket could try the
  alternatives Binance documents: the same host on port 443, or the
  market-data-only endpoint `wss://data-stream.binance.vision`.
- **Search and add pairs.** The eight pairs are hard-coded in `PAIRS`
  (`config.js`) and the stream URL is built from them once, so following another
  coin means editing the code. A search box could list Binance's USDT pairs from
  the REST `exchangeInfo` endpoint, which also gives the tick size that `decimals`
  is based on, and add the chosen pair to the open connection with Binance's
  `SUBSCRIBE` message, without reconnecting. The list of pairs would then move
  into Redux and be saved to `localStorage` like the stars.
- **Remember the chosen brand.** A user who picks CryptoFun gets ProTrader back
  after every reload, because the `theme` reducer always starts at `protrader`
  and `store.js` saves only the stars. The same pattern as the stars would fix it:
  read the saved brand as the initial state (if it is still in `THEMES`) and
  write it back from a saga on `THEME_CHANGED`, like `persistPinsSaga` does. With nothing
  saved yet, the first brand could follow the system's light or dark setting.
- **Show the price direction without relying on colour.** The only sign that a
  price went up or down is a green or red flash lasting 300ms, which a
  colour-blind user, or anyone who looked away, misses. The reducer already
  keeps the last `direction` of each pair, so `PriceCell` in `Row.jsx` could show
  a small ▲ or ▼ next to the price, with a visually hidden "up" or "down" for
  screen readers.
- **Add jitter to the reconnection delay.** `socketSaga` waits exactly 1s, 2s, 4s …
  so when Binance drops many connections at once (a server restart, an outage),
  every open dashboard retries at the same moments and the reconnections reach the
  server in waves. Multiplying the delay by a random factor, for example between
  0.5 and 1, spreads them out; it is a one-line change in `sagas.js`.
- **Format numbers for the user's locale.** `Row.jsx` always formats with
  `'en-US'`, so an Italian or German user reads 1,234.56 where they would write
  1.234,56. Using the browser's locale fixes that, and creating one
  `Intl.NumberFormat` per pair once, instead of calling `toLocaleString` with
  options on every update, avoids building a new formatter each time.
- **Translate the interface.** Every visible label is written in English inside
  the components: `STATUS_LABELS` and "Brand" in `App.jsx`, the "Pin …" label
  read by screen readers and "24h" in `Row.jsx`. Moving them into one messages
  file per language (`en`, `it`, …) with named keys, read through a small `t()`
  function or a standard library such as react-intl or i18next, would make a new
  language one more file. The language could start from `navigator.language`, be
  saved to `localStorage` like the stars and be set as `lang` on `<html>` so
  screen readers pronounce the text correctly; the same choice would then drive
  the number formatting described above.
- **Format the code automatically.** There is no formatter in the project:
  `package.json` has neither Prettier nor a format script, so the style is kept
  by hand. Adding Prettier as a devDependency with an exact version, plus a small
  `.prettierrc` that pins the style the code already follows (single quotes,
  semicolons, trailing commas, `printWidth: 100`), and two scripts, `format` and
  `format:check`, would make it automatic. Running `format:check` in CI or in a
  pre-commit hook keeps every change consistent and removes style comments from
  code review.
