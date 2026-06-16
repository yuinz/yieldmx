import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.tsx';
import './index.css';

// Safety hook: suppress cross-origin third-party script error leaks (e.g. TradingView / browser extensions)
window.addEventListener('error', (event) => {
  if (
    !event ||
    !event.message ||
    event.message.includes('Script error') ||
    event.message === 'Script error.' ||
    event.message === 'Script error' ||
    (event.filename && event.filename.includes('tradingview'))
  ) {
    event.stopImmediatePropagation();
    event.preventDefault();
  }
}, true);

// Standard secondary global error trap
window.onerror = function (message, source, lineno, colno, error) {
  const msg = String(message || '');
  if (
    msg.includes('Script error') ||
    (source && source.includes('tradingview')) ||
    (error && error.message && error.message.includes('Script error'))
  ) {
    return true; // Stop browser from putting "Script error." in debug console log
  }
  return false;
};

// Silence from console.error to keep user logs fully clean
const originalConsoleError = console.error;
console.error = function (...args) {
  const argStr = args.map(a => String(a)).join(' ');
  if (
    argStr.includes('Script error') ||
    argStr.includes('tradingview') ||
    argStr.includes('cross-origin') ||
    argStr.includes('websocket') ||
    argStr.includes('HMR')
  ) {
    return; // Suppress third-party noise or iframe networking errors
  }
  originalConsoleError.apply(console, args);
};

window.addEventListener('unhandledrejection', (event) => {
  if (event.reason) {
    const msg = String(event.reason.message || event.reason);
    if (msg.includes('Script error') || msg.includes('tradingview')) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

