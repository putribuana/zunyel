import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource/chelsea-market/latin-400.css';
import './styles/tokens.css';
import './styles/global.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
