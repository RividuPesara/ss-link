import { createRoot } from 'react-dom/client';
import { LOCALE } from '../locale';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App locale={LOCALE} />);
