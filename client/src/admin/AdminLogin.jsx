/**
 * ADMIN LOGIN
 * ===========
 *
 * The sign-in screen of the admin panel (/admin): one password field and a button. The password is
 * checked on the server; this component only sends it and shows the result.
 *
 * Behaviour
 * ---------
 *  - A labelled password input (with browser password-manager support) and a "Sign in" button that shows a
 *    spinner while waiting.
 *  - Errors (wrong password, too many attempts, panel not configured) appear under the field with
 *    role="alert".
 *  - On success it calls `onSignedIn` so the panel switches to the dashboard.
 *
 * Use cases
 * ---------
 *  - Faculty open https://<site>/admin and enter the admin password they were given.
 */
import { useState } from 'react';
import { Icon } from '../components/common/Icon.jsx';
import { login } from './api.js';

/**
 * Renders the login card.
 * @param {{onSignedIn: () => void}} props Called after a successful login.
 * @returns {JSX.Element} The login screen.
 */
export function AdminLogin({ onSignedIn }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  /**
   * Submits the password to the server.
   * @param {React.FormEvent} e Submit event.
   * @returns {Promise<void>}
   */
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(password);
      onSignedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card admin-login">
      <h1>Admin sign in</h1>
      <p className="help">See every learner's reports. Ask the project owner for the password.</p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="admin-password">Admin password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </div>
        {error && <div className="err show" role="alert">{error}</div>}
        <button className="btn primary wide" type="submit" disabled={busy || !password}>
          {busy ? <><span className="spin" aria-hidden="true" /><span>Signing in…</span></> : <><Icon name="check" /><span>Sign in</span></>}
        </button>
      </form>
    </section>
  );
}
