import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './fonts.css';
import './index.css';
import { startCockpit } from './cockpit.ts';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

startCockpit();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
