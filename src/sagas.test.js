import { describe, it, expect, vi, afterEach } from 'vitest';
import { legacy_createStore, applyMiddleware } from 'redux';
import createSagaMiddleware from 'redux-saga';
import { delay, put } from 'redux-saga/effects';
import { reducer, connectionChanged, pinToggled } from './reducers.js';
import { STORAGE_KEY } from './store.js';
import { socketSaga, persistPinsSaga } from './sagas.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('socketSaga', () => {
  it('waits 1s after the first close and 2s after the second', () => {
    // A fake socket: the saga only creates it and closes it, no network is used.
    vi.stubGlobal('WebSocket', class {
      close() {}
    });
    // A saga yields plain effect objects, so the generator can be stepped by
    // hand and each effect compared with the one it should describe.
    const saga = socketSaga();

    expect(saga.next().value).toEqual(put(connectionChanged('connecting')));
    // The channel is created inside the saga, so only the effect type is checked.
    expect(saga.next().value.type).toBe('TAKE');
    expect(saga.next({ type: 'close' }).value).toEqual(put(connectionChanged('retrying')));
    expect(saga.next().value).toEqual(delay(1000));

    expect(saga.next().value).toEqual(put(connectionChanged('connecting')));
    expect(saga.next().value.type).toBe('TAKE');
    expect(saga.next({ type: 'close' }).value).toEqual(put(connectionChanged('retrying')));
    expect(saga.next().value).toEqual(delay(2000));
  });
});

describe('persistPinsSaga', () => {
  it('saves the stars after each toggle, as the reducer left them', () => {
    const saved = {};
    vi.stubGlobal('localStorage', {
      setItem: (key, value) => {
        saved[key] = value;
      },
    });
    // A real store, so the saga runs after the reducer exactly as in the app.
    const sagaMiddleware = createSagaMiddleware();
    const store = legacy_createStore(reducer, applyMiddleware(sagaMiddleware));
    sagaMiddleware.run(persistPinsSaga);

    store.dispatch(pinToggled('BTCUSDT'));
    expect(JSON.parse(saved[STORAGE_KEY])).toEqual(['BTCUSDT']);
    store.dispatch(pinToggled('BTCUSDT'));
    expect(JSON.parse(saved[STORAGE_KEY])).toEqual([]);
  });
});
