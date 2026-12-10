import { eventChannel, buffers } from 'redux-saga';
import { all, delay, put, select, take, takeEvery } from 'redux-saga/effects';
import { PAIRS } from './config.js';
import { tickerReceived, connectionChanged, PIN_TOGGLED } from './reducers.js';
import { STORAGE_KEY } from './store.js';

// One combined stream for all pairs, e.g. ...?streams=btcusdt@ticker/ethusdt@ticker
const URL =
  'wss://stream.binance.com:9443/stream?streams=' +
  PAIRS.map((pair) => pair.symbol.toLowerCase() + '@ticker').join('/');

// Opens the socket, turns its events into actions and reconnects when it closes.
export function* socketSaga() {
  let attempts = 0;
  while (true) {
    yield put(connectionChanged('connecting'));
    const socket = new WebSocket(URL);

    // An eventChannel turns the socket callbacks into a queue the saga reads
    // with `take`. The expanding buffer keeps every message that arrives while
    // the saga is busy dispatching the previous one; by default an eventChannel
    // has no buffer and drops them. The returned function runs on `channel.close()`.
    const channel = eventChannel((emit) => {
      socket.onopen = () => emit({ type: 'open' });
      socket.onmessage = (event) => emit({ type: 'message', payload: JSON.parse(event.data) });
      // `close` always follows `error`, and also covers the 24h server limit
      // and shutdowns, so it is the only event that leads to a reconnect.
      // It is a normal event rather than `END`: taking `END` would terminate
      // this saga, and with it every future reconnection.
      socket.onclose = () => emit({ type: 'close' });
      return () => socket.close();
    }, buffers.expanding());

    try {
      while (true) {
        const event = yield take(channel);
        if (event.type === 'close') {
          break;
        }
        if (event.type === 'open') {
          yield put(connectionChanged('connected'));
          continue;
        }
        // The backoff is reset only once data flows: a server that accepts the
        // connection and closes it straight away still gets increasing delays.
        attempts = 0;
        const { data } = event.payload;
        // Binance also sends control events such as `serverShutdown`.
        if (data?.e !== '24hrTicker') {
          continue;
        }
        // Binance sends numbers as strings: convert once, here at the boundary.
        yield put(tickerReceived(data.s, Number(data.c), Number(data.P)));
      }
    } finally {
      channel.close();
    }

    // Exponential backoff: 1s, 2s, 4s ... capped at 30s.
    yield put(connectionChanged('retrying'));
    yield delay(Math.min(1000 * 2 ** attempts, 30000));
    attempts += 1;
  }
}

// Saves the stars after every toggle. `takeEvery` runs the worker after the
// reducer has handled the action, so `select` already sees the new stars, and
// every toggle is saved; the ticker updates never wake this saga.
export function* persistPinsSaga() {
  yield takeEvery(PIN_TOGGLED, function* () {
    // `select` reads the current state; `pinned` is the Immutable Set
    // produced by the `pinned` reducer.
    const pinned = yield select((state) => state.pinned);
    try {
      // `toArray()` converts the Immutable Set into a plain array that
      // JSON.stringify can serialise.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pinned.toArray()));
    } catch {
      // Storage can be unavailable (e.g. blocked by the browser): the stars
      // still work for this session, they just won't survive a reload.
    }
  });
}

// `all` starts both sagas in parallel; each one runs for the whole session.
export function* rootSaga() {
  yield all([socketSaga(), persistPinsSaga()]);
}

// Previous implementation without redux-saga, kept for comparison. The live
// version is socketSaga above. It was called once from main.jsx as `connect(store)`.
//
// import { PAIRS } from './config.js';
// import { tickerReceived, connectionChanged } from './reducers.js';
//
// // One combined stream for all pairs, e.g. ...?streams=btcusdt@ticker/ethusdt@ticker
// const URL =
//   'wss://stream.binance.com:9443/stream?streams=' +
//   PAIRS.map((pair) => pair.symbol.toLowerCase() + '@ticker').join('/');
//
// let attempts = 0;
//
// export function connect(store) {
//   store.dispatch(connectionChanged('connecting'));
//   const socket = new WebSocket(URL);
//
//   socket.onopen = () => {
//     store.dispatch(connectionChanged('connected'));
//   };
//
//   socket.onmessage = (event) => {
//     // The backoff is reset only once data flows: a server that accepts the
//     // connection and closes it straight away still gets increasing delays.
//     attempts = 0;
//     const { data } = JSON.parse(event.data);
//     // Binance also sends control events such as `serverShutdown`.
//     if (data?.e !== '24hrTicker') {
//       return;
//     }
//     // Binance sends numbers as strings: convert once, here at the boundary.
//     store.dispatch(tickerReceived(data.s, Number(data.c), Number(data.P)));
//   };
//
//   // `close` always follows `error`, and also covers the 24h server limit and
//   // shutdowns, so this is the only place that schedules a reconnect.
//   // Exponential backoff: 1s, 2s, 4s ... capped at 30s.
//   socket.onclose = () => {
//     store.dispatch(connectionChanged('retrying'));
//     const delay = Math.min(1000 * 2 ** attempts, 30000);
//     attempts += 1;
//     setTimeout(() => connect(store), delay);
//   };
// }
