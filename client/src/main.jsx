/**
 * CLIENT ENTRY POINT
 * ==================
 *
 * Mounts the React app into #root and loads the stylesheets in dependency order:
 * design tokens first (CSS variables for both themes), then base styles, then one stylesheet per
 * feature (setup, student character, session, report, admin).
 *
 * Use cases
 * ---------
 *  - Referenced by client/index.html as the Vite entry module.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { info } from './lib/logger.js';
import './styles/tokens.css';
import './styles/base.css';
import './styles/setup.css';
import './styles/student.css';
import './styles/session.css';
import './styles/report.css';
import './styles/admin.css';

info('app', 'mounting Teach-It-Back');
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
