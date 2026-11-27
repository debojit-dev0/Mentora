/**
 * APP ROOT
 * ========
 *
 * Chooses between the student app and the admin panel (path /admin), and for students wires the
 * three screens together and owns the page chrome.
 *
 *   phase "setup"   -> <SetupScreen/>   pick topic, student and language
 *   phase "session" -> <SessionScreen/> live voice conversation
 *   phase "report"  -> <ReportScreen/>  knowledge-gap report
 *
 * It calls the two app-level hooks once (`useTheme`, `useTeachSession`), renders the shared header,
 * the SVG sprite, a skip-link for keyboard users and a small toast area (`role="status"`) used for
 * feedback such as "Study plan copied".
 *
 * Use cases
 * ---------
 *  - The only component mounted by main.jsx.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from './config.js';
import { Header } from './components/common/Header.jsx';
import { Sprite } from './components/common/Icon.jsx';
import { ReportScreen } from './components/report/ReportScreen.jsx';
import { SessionScreen } from './components/session/SessionScreen.jsx';
import { SetupScreen } from './components/setup/SetupScreen.jsx';
import { AdminApp } from './admin/AdminApp.jsx';
import { useTeachSession } from './hooks/useTeachSession.js';
import { useTheme } from './hooks/useTheme.js';

/**
 * Renders the application.
 * @returns {JSX.Element} The app.
 */
export default function App() {
  const { theme, toggle } = useTheme();
  const isAdmin = location.pathname.replace(/\/+$/, '') === '/admin';
  return isAdmin ? <AdminApp theme={theme} onToggleTheme={toggle} /> : <PublicApp theme={theme} onToggleTheme={toggle} />;
}

/**
 * The student-facing app (setup, live session, report).
 * @param {{theme: 'light'|'dark', onToggleTheme: () => void}} props Theme state from the app root.
 * @returns {JSX.Element} The public app.
 */
function PublicApp({ theme, onToggleTheme: toggle }) {
  const session = useTeachSession();
  const [toast, setToast] = useState('');
  // A new screen (setup, session, report) always starts at the top, especially on phones.
  useEffect(() => { window.scrollTo({ top: 0, left: 0 }); }, [session.phase]);
  const toastTimer = useRef(null);

  /**
   * Shows a short message in the toast area.
   * @param {string} text Message to show.
   * @returns {void}
   */
  const showToast = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), CONFIG.ui.toastMs);
  }, []);

  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <Sprite />
      <div className="app">
        <Header theme={theme} onToggleTheme={toggle} onHome={session.reset} />
        <main id="main">
          {session.phase === 'setup' && <SetupScreen starting={session.starting} onStart={session.start} />}
          {session.phase === 'session' && <SessionScreen session={session} />}
          {session.phase === 'report' && session.reportData && <ReportScreen data={session.reportData} topic={session.topic} language={session.language} onAgain={session.reset} onToast={showToast} />}
        </main>
      </div>
      <div className={`toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
    </>
  );
}
