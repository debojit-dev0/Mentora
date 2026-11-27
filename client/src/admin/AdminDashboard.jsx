/**
 * ADMIN DASHBOARD
 * ===============
 *
 * The main screen of the admin panel: every learning session saved by the app.
 *
 * What it shows
 * -------------
 *  - Stat cards: number of sessions, completed reports, distinct learners, average understanding score.
 *  - Filters: search by learner name or topic, status (completed / no report / left early), language, and a
 *    sort order (newest, oldest, highest or lowest score, name).
 *  - A table (cards on phones) with date, learner, topic, student, language, score and status. Clicking a
 *    row opens that learner's full report (SessionDetail).
 *  - Actions: Refresh, Export CSV (for spreadsheets), Sign out.
 *
 * Data handling
 * -------------
 * Only summaries are loaded for the list (transcripts and reports are fetched when a row is opened). If the
 * token has expired the API client throws AuthError and the panel returns to the login screen.
 *
 * Use cases
 * ---------
 *  - Faculty reviewing how a class is doing, finding one learner's report, or exporting results.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/common/Icon.jsx';
import { AuthError, downloadCsv, listSessions } from './api.js';
import { STATUS_LABELS, computeStats, filterSessions, formatDate, formatDuration, sortSessions } from './format.js';

/**
 * Renders the dashboard.
 * @param {{onOpen: (id: string) => void, onSignOut: () => void}} props Row-click handler and sign-out handler.
 * @returns {JSX.Element} The dashboard.
 */
export function AdminDashboard({ onOpen, onSignOut }) {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [language, setLanguage] = useState('');
  const [sort, setSort] = useState('newest');

  /**
   * Loads (or reloads) the session list.
   * @returns {Promise<void>}
   */
  const load = useCallback(async () => {
    setError('');
    try {
      setSessions(await listSessions());
    } catch (e) {
      if (e instanceof AuthError) onSignOut();
      else setError(e.message);
    }
  }, [onSignOut]);

  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => computeStats(sessions || []), [sessions]);
  const languages = useMemo(() => [...new Set((sessions || []).map((s) => s.language))].sort(), [sessions]);
  const rows = useMemo(() => sortSessions(filterSessions(sessions || [], { text, status, language }), sort), [sessions, text, status, language, sort]);

  /**
   * Downloads the CSV export, showing errors in the banner.
   * @returns {Promise<void>}
   */
  async function exportCsv() {
    try {
      await downloadCsv();
    } catch (e) {
      if (e instanceof AuthError) onSignOut();
      else setError(e.message);
    }
  }

  return (
    <section className="admin">
      <div className="admin-head">
        <h1>Learning reports</h1>
        <div className="admin-actions">
          <button className="btn ghost" onClick={load}><Icon name="redo" /><span>Refresh</span></button>
          <button className="btn ghost" onClick={exportCsv}><Icon name="copy" /><span>Export CSV</span></button>
          <button className="btn dark" onClick={onSignOut}><span>Sign out</span></button>
        </div>
      </div>

      {error && <div className="err show" role="alert">{error}</div>}

      <div className="stats">
        <div className="stat"><b>{stats.total}</b><span>Sessions</span></div>
        <div className="stat"><b>{stats.completed}</b><span>Reports generated</span></div>
        <div className="stat"><b>{stats.learners}</b><span>Learners</span></div>
        <div className="stat"><b>{stats.avgScore ?? '–'}</b><span>Average score</span></div>
      </div>

      <div className="card filters">
        <div className="field">
          <label htmlFor="f-text">Search name or topic</label>
          <input id="f-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Debojit or photosynthesis" />
        </div>
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-lang">Language</label>
          <select id="f-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All</option>
            {languages.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-sort">Sort by</label>
          <select id="f-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="high">Highest score</option>
            <option value="low">Lowest score</option>
            <option value="name">Name A to Z</option>
          </select>
        </div>
      </div>

      {sessions === null && !error && <p className="help">Loading sessions…</p>}
      {sessions && rows.length === 0 && <div className="card empty-admin">{sessions.length === 0 ? 'No sessions saved yet. They appear here as soon as learners finish or leave a session.' : 'No sessions match these filters.'}</div>}

      {rows.length > 0 && (
        <div className="card table-wrap">
          <table className="sessions">
            <thead>
              <tr><th>Date</th><th>Learner</th><th>Topic</th><th>Student</th><th>Language</th><th>Score</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} tabIndex={0} onClick={() => onOpen(s.id)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(s.id); }}>
                  <td data-label="Date">{formatDate(s.createdAt)}<small>{formatDuration(s.durationSec)}</small></td>
                  <td data-label="Learner"><b>{s.learnerName}</b></td>
                  <td data-label="Topic">{s.topic}</td>
                  <td data-label="Student">{s.personaName}</td>
                  <td data-label="Language">{s.language}</td>
                  <td data-label="Score">{typeof s.score === 'number' ? <span className="score-pill">{s.score}</span> : '–'}</td>
                  <td data-label="Status"><span className={`status-pill s-${s.status}`}>{STATUS_LABELS[s.status] || s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
