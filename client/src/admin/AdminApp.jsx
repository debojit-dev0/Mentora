/**
 * ADMIN APP (the /admin page)
 * ===========================
 *
 * The container of the admin panel. App.jsx renders it instead of the student app when the page path is
 * `/admin`.
 *
 * Flow
 * ----
 *   not signed in  -> <AdminLogin/>
 *   signed in      -> <AdminDashboard/> (list)  --click a row-->  <SessionDetail/> (one learner's report)
 *
 * "Signed in" simply means a valid admin token is stored in sessionStorage (see admin/api.js). Signing out, or
 * an expired token detected by any API call, clears it and returns to the login screen.
 *
 * It uses the same header (logo and theme toggle), icon sprite and styles as the student app; clicking the
 * logo returns to the public site.
 *
 * Use cases
 * ---------
 *  - Faculty open https://<your-site>/admin to review the learning reports of all students.
 */
import { useCallback, useState } from 'react';
import { Header } from '../components/common/Header.jsx';
import { Sprite } from '../components/common/Icon.jsx';
import { AdminDashboard } from './AdminDashboard.jsx';
import { AdminLogin } from './AdminLogin.jsx';
import { SessionDetail } from './SessionDetail.jsx';
import { clearToken, getToken } from './api.js';

/**
 * Renders the admin panel.
 * @param {{theme: 'light'|'dark', onToggleTheme: () => void}} props Theme state from the app root.
 * @returns {JSX.Element} The admin panel.
 */
export function AdminApp({ theme, onToggleTheme }) {
  const [signedIn, setSignedIn] = useState(Boolean(getToken()));
  const [openId, setOpenId] = useState(null);

  /**
   * Signs out and returns to the login screen.
   * @returns {void}
   */
  const signOut = useCallback(() => {
    clearToken();
    setOpenId(null);
    setSignedIn(false);
  }, []);

  return (
    <>
      <Sprite />
      <div className="app">
        <Header theme={theme} onToggleTheme={onToggleTheme} onHome={() => { location.href = '/'; }} />
        <main id="main">
          {!signedIn && <AdminLogin onSignedIn={() => setSignedIn(true)} />}
          {signedIn && !openId && <AdminDashboard onOpen={setOpenId} onSignOut={signOut} />}
          {signedIn && openId && <SessionDetail id={openId} onBack={() => setOpenId(null)} onSignOut={signOut} />}
        </main>
      </div>
    </>
  );
}
