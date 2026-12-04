import { PAIRS } from './config.js';
import { tickerReceived, connectionChanged } from './reducers.js';

// One combined stream for all pairs, e.g. ...?streams=btcusdt@ticker/ethusdt@ticker
const URL =
  'wss://stream.binance.com:9443/stream?streams=' +
  PAIRS.map((pair) => pair.symbol.toLowerCase() + '@ticker').join('/');

let attempts = 0;

export function connect(store) {
  store.dispatch(connectionChanged('connecting'));
  const socket = new WebSocket(URL);

  socket.onopen = () => {
    store.dispatch(connectionChanged('connected'));
  };

  socket.onmessage = (event) => {
    // The backoff is reset only once data flows: a server that accepts the
    // connection and closes it straight away still gets increasing delays.
    attempts = 0;
    const { data } = JSON.parse(event.data);
    // Binance also sends control events such as `serverShutdown`.
    if (data?.e !== '24hrTicker') {
      return;
    }
    // Binance sends numbers as strings: convert once, here at the boundary.
    store.dispatch(tickerReceived(data.s, Number(data.c), Number(data.P)));
  };

  // `close` always follows `error`, and also covers the 24h server limit and
  // shutdowns, so this is the only place that schedules a reconnect.
  // Exponential backoff: 1s, 2s, 4s ... capped at 30s.
  socket.onclose = () => {
    store.dispatch(connectionChanged('retrying'));
    const delay = Math.min(1000 * 2 ** attempts, 30000);
    attempts += 1;
    setTimeout(() => connect(store), delay);
  };
}
