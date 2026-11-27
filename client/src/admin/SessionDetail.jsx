/**
 * ADMIN SESSION DETAIL
 * ====================
 *
 * Shows ONE learner's session in full, so faculty can read exactly what the learner taught and how the AI
 * assessed it.
 *
 * Sections
 * --------
 *  - Header facts: learner name, topic, student (persona), language, date, duration, words spoken, status.
 *  - The knowledge-gap report, reusing the same components the student saw: score card, strengths, concept
 *    map, misconceptions, study next, practice questions and the "how this was analysed" note. When no report
 *    exists (the learner left early or said too little) a short explanation is shown instead.
 *  - The full transcript of the conversation.
 *  - A two-step "Delete this session" control (privacy: remove a learner's data on request). The first click
 *    asks for confirmation inline; the second deletes permanently.
 *
 * Use cases
 * ---------
 *  - Reviewing one student's understanding, checking the AI's feedback quality, or deleting stored data.
 */
import { useEffect, useState } from 'react';
import { Icon } from '../components/common/Icon.jsx';
import { Transcript } from '../components/session/Transcript.jsx';
import { AnalysisNote, ConceptCard, ListSection, ScoreCard } from '../components/report/ReportParts.jsx';
import { countByStatus, sortConcepts } from '../lib/format.js';
import { AuthError, deleteSession, getSession } from './api.js';
import { STATUS_LABELS, formatDate, formatDuration } from './format.js';

/**
 * Renders one session in detail.
 * @param {{id: string, onBack: () => void, onSignOut: () => void}} props Session id, a handler returning to the list, and a sign-out handler.
 * @returns {JSX.Element} The detail view.
 */
export function SessionDetail({ id, onBack, onSignOut }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let alive = true;
    getSession(id).then((d) => { if (alive) setDoc(d); }).catch((e) => {
      if (e instanceof AuthError) onSignOut();
      else if (alive) setError(e.message);
    });
    return () => { alive = false; };
  }, [id, onSignOut]);

  /**
   * Deletes this session and returns to the list.
   * @returns {Promise<void>}
   */
  async function remove() {
    try {
      await deleteSession(id);
      onBack();
    } catch (e) {
      if (e instanceof AuthError) onSignOut();
      else setError(e.message);
    }
  }

  if (error) return <section className="admin"><button className="btn ghost" onClick={onBack}>Back</button><div className="err show" role="alert">{error}</div></section>;
  if (!doc) return <section className="admin"><p className="help">Loading…</p></section>;

  const report = doc.report;
  const concepts = report ? sortConcepts(report.concepts || []) : [];
  const messages = (doc.transcript || []).map((t, i) => ({ id: i, role: t.role, text: t.text }));

  return (
    <section className="admin detail">
      <div className="admin-head">
        <button className="btn ghost" onClick={onBack}><Icon name="arrow" className="flip" /><span>All sessions</span></button>
        {confirming ? (
          <div className="admin-actions" role="group" aria-label="Confirm delete">
            <span className="help">Delete permanently?</span>
            <button className="btn dark" onClick={remove}>Yes, delete</button>
            <button className="btn ghost" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        ) : <button className="btn ghost" onClick={() => setConfirming(true)}><Icon name="x" /><span>Delete this session</span></button>}
      </div>

      <div className="card facts-card">
        <h1>{doc.learnerName}</h1>
        <dl className="facts-grid">
          <div><dt>Topic</dt><dd>{doc.topic}</dd></div>
          <div><dt>Student</dt><dd>{doc.personaName}</dd></div>
          <div><dt>Language</dt><dd>{doc.language}</dd></div>
          <div><dt>Date</dt><dd>{formatDate(doc.createdAt)}</dd></div>
          <div><dt>Duration</dt><dd>{formatDuration(doc.durationSec)}</dd></div>
          <div><dt>Words said</dt><dd>{doc.studentWords}</dd></div>
          <div><dt>Status</dt><dd><span className={`status-pill s-${doc.status}`}>{STATUS_LABELS[doc.status] || doc.status}</span></dd></div>
        </dl>
      </div>

      {report ? (
        <div className="report">
          <div className="card"><ScoreCard score={report.understanding_score} headline={report.headline} counts={countByStatus(concepts)} /></div>
          <div className="card"><ListSection title="What they nailed" icon="star" items={report.strengths} /></div>
          <div className="card">
            <section className="rsec">
              <h3><Icon name="bulb" />Concept map</h3>
              <div className="concept-grid">{concepts.map((c, i) => <ConceptCard key={c.name + i} concept={c} index={i} />)}</div>
            </section>
          </div>
          <div className="two">
            <div className="card"><ListSection title="Misconceptions to fix" icon="alert" items={report.misconceptions} /></div>
            <div className="card"><ListSection title="Study next" icon="book" items={report.study_next} /></div>
          </div>
          <div className="card"><ListSection title="Practice questions" icon="q" items={report.practice_questions} numbered /></div>
          <AnalysisNote meta={report.meta} />
        </div>
      ) : (
        <div className="card empty-admin">{doc.status === 'incomplete' ? 'The learner left before finishing, so no report was generated. Their conversation is below.' : doc.note || 'No report was generated for this session.'}</div>
      )}

      <div className="card">
        <h2 className="convo-title">Conversation</h2>
        <div className="admin-transcript"><Transcript messages={messages} /></div>
      </div>
    </section>
  );
}
