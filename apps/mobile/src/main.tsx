import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AccountProvider } from './account';
import { LocalChefProvider } from './localChef/LocalChefProvider';
import { StoreProvider } from './state';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

createRoot(container).render(
  <StrictMode>
    <StoreProvider>
      <AccountProvider>
        <LocalChefProvider>
          <App />
        </LocalChefProvider>
      </AccountProvider>
    </StoreProvider>
  </StrictMode>,
);
