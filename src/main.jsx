import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store, sagaMiddleware } from './store.js';
import { rootSaga } from './sagas.js';
import App from './App.jsx';
import './theme.scss';

// The sagas are started once, outside React: re-renders, StrictMode double
// effects and theme switches can never open a second connection.
sagaMiddleware.run(rootSaga);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
