import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store.js';
import { connect } from './socket.js';
import App from './App.jsx';
import './theme.scss';

// The socket is opened once, outside React: re-renders, StrictMode double
// effects and theme switches can never open a second connection.
connect(store);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
