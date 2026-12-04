// Pairs shown in the dashboard, in display order. `decimals` matches the
// Binance tick size, so every real price move is visible.
export const PAIRS = [
  { symbol: 'BTCUSDT', label: 'BTC/USDT', decimals: 2 },
  { symbol: 'ETHUSDT', label: 'ETH/USDT', decimals: 2 },
  { symbol: 'BNBUSDT', label: 'BNB/USDT', decimals: 2 },
  { symbol: 'SOLUSDT', label: 'SOL/USDT', decimals: 2 },
  { symbol: 'XRPUSDT', label: 'XRP/USDT', decimals: 4 },
  { symbol: 'ADAUSDT', label: 'ADA/USDT', decimals: 4 },
  { symbol: 'DOGEUSDT', label: 'DOGE/USDT', decimals: 5 },
  { symbol: 'LTCUSDT', label: 'LTC/USDT', decimals: 2 },
];

// Each brand is a block of CSS variables in theme.scss keyed by `id`.
// Adding a brand means adding one block there and one entry here.
export const THEMES = [
  { id: 'protrader', name: 'ProTrader' },
  { id: 'cryptofun', name: 'CryptoFun' },
];
