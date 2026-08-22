import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import { applyStoredTheme, useStore } from '@/store';
import '@/styles/base.css';

applyStoredTheme();
void useStore.getState().bootstrapSession();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
