import { createRoot } from 'react-dom/client';
import { toFailure, watchConsole } from '../failure';
import { App } from './App';

const { reportFailure } = window.sslink;
watchConsole(console, reportFailure);
// Sin `error` son avisos del navegador (p. ej. los de ResizeObserver), no fallos.
window.addEventListener('error', (e) => e.error && reportFailure(toFailure(['Error sin capturar en la ventana:', e.error])));
window.addEventListener('unhandledrejection', (e) => reportFailure(toFailure(['Rechazo sin capturar en la ventana:', e.reason])));

createRoot(document.getElementById('root')!).render(<App />);
