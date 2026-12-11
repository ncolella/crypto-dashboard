import { useLayoutEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { THEMES } from './config.js';
import { themeChanged, orderPairs } from './reducers.js';
import Row from './Row.jsx';
import styles from './App.module.scss';

const STATUS_LABELS = {
  connecting: 'Connecting',
  connected: 'Connected',
  retrying: 'Disconnected / Retrying',
};

export default function App() {
  const theme = useSelector((state) => state.theme);
  const connection = useSelector((state) => state.connection);
  const pinned = useSelector((state) => state.pinned);
  const dispatch = useDispatch();
  const brandName = THEMES.find((item) => item.id === theme).name;

  // The theme is only an attribute on <html>: switching it swaps the CSS
  // variables for the whole page, without remounting the tree or touching the
  // socket. A layout effect runs before the browser paints, so the first frame
  // already has the brand colours.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.brand}>{brandName}</h1>
        <p className={styles.status} data-status={connection} role="status">
          {STATUS_LABELS[connection]}
        </p>
        <label className={styles.picker}>
          Brand
          <select value={theme} onChange={(event) => dispatch(themeChanged(event.target.value))}>
            {THEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main className={styles.main}>
        <ul className={styles.list}>
          {orderPairs(pinned).map((pair) => (
            <Row key={pair.symbol} pair={pair} />
          ))}
        </ul>
      </main>
    </>
  );
}
