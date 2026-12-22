import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './fonts.css';
import './index.css';
import { applyTheme } from './theme.ts';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

// Day until the car says otherwise. Issue 51 switches this automatically.
applyTheme('day');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
