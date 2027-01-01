import '@fontsource/shippori-mincho/500.css';
import '@fontsource/zen-kaku-gothic-new/400.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startPlayerTwo } from './net/playertwo';
import { App } from './ui/App';
import './ui/styles.css';

startPlayerTwo();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
