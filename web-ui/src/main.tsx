import './olderBrowsers.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connectAndroid } from './android.ts';
import { App } from './App.tsx';
import { startChime } from './chime.ts';
import './fonts.css';
import './index.css';
import { startCockpit } from './cockpit.ts';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

startCockpit();
connectAndroid();
startChime();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
