import { memo, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { pinToggled } from './reducers.js';
import styles from './Row.module.scss';

const FLASH_MS = 300;
// Fixed on purpose: matches the English UI and crypto platform conventions, and reads
// the same on every machine. It could follow the user's locale (see README).
const LOCALE = 'en-US';

function PriceCell({ price, direction, decimals }) {
  const ref = useRef(null);
  const animation = useRef(null);

  // The flash is an event, not state: the Web Animations API plays it for
  // 300ms and then the cell is back to its normal style. A running flash is
  // cancelled before a new one starts, and moving the row (pin) does not
  // replay it.
  useEffect(() => {
    if (!direction) {
      return;
    }
    animation.current?.cancel();
    animation.current = ref.current.animate(
      [{ backgroundColor: `var(--${direction}-bg)` }, { backgroundColor: 'transparent' }],
      FLASH_MS,
    );
  }, [price, direction]);

  return (
    <span ref={ref} className={styles.price}>
      {price === undefined
        ? '—'
        : price.toLocaleString(LOCALE, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })}
    </span>
  );
}

function Row({ pair }) {
  // Each row subscribes to its own ticker. Unchanged tickers keep the same
  // Immutable reference, so only the row that actually changed re-renders.
  // `get` returns `undefined` until the first update for this pair arrives.
  const ticker = useSelector((state) => state.tickers.get(pair.symbol));
  // `has` checks whether the symbol is in the Immutable Set of stars.
  const isPinned = useSelector((state) => state.pinned.has(pair.symbol));
  const dispatch = useDispatch();

  // `ticker?.get(...)` reads one field of the ticker Map (if it exists yet).
  const price = ticker?.get('price');
  const direction = ticker?.get('direction');
  const change = ticker?.get('changePercent');

  let changeClass = styles.change;
  if (change > 0) changeClass += ' ' + styles.up;
  if (change < 0) changeClass += ' ' + styles.down;

  return (
    <li className={styles.row}>
      <button
        type="button"
        className={styles.star}
        aria-pressed={isPinned}
        aria-label={`Pin ${pair.label}`}
        onClick={() => dispatch(pinToggled(pair.symbol))}
      >
        {isPinned ? '★' : '☆'}
      </button>
      <span className={styles.symbol}>{pair.label}</span>
      <span className={styles.quote}>
        <PriceCell price={price} direction={direction} decimals={pair.decimals} />
        <span className={changeClass}>
          {change === undefined
            ? '—'
            : change.toLocaleString(LOCALE, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
                signDisplay: 'exceptZero',
              }) + '%'}
          <span className={styles.period}>24h</span>
        </span>
      </span>
    </li>
  );
}

// `pair` is a constant object from PAIRS, so memo skips this row whenever the
// parent re-renders (theme, connection or star changes elsewhere).
export default memo(Row);
