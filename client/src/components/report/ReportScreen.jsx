/**
 * REPORT SCREEN
 * =============
 *
 * Shows the result of a session: the knowledge-gap report. Layout (top to bottom):
 *   1. Score card (score, headline, status tally and bar).
 *   2. What you nailed.
 *   3. Concept map: one card per concept, problems first, with evidence and fix.
 *   4. Misconceptions to fix  |  Study next  (two columns on wide screens).
 *   5. Practice questions.
 *   5b. Visual study aid: a button that asks the Gemini image model to draw a diagram of the topic.
 *   6. How it was analysed (models, routing reason, confidence), and a note that the report was saved for faculty.
 *   7. Actions: teach another topic, copy the study plan.
 *
 * When the server could not produce a report (too little speech, off topic) a friendly message
 * with a "try again" button is shown instead.
 *
 * Use cases
 * ---------
 *  - Deciding what to study next after teaching a topic.
 *  - Sharing a study plan (copied as plain text).
 */
import { useEffect, useRef } from 'react';
import { CONFIG } from '../../config.js';
import { copyText, countByStatus, sortConcepts, studyPlanText } from '../../lib/format.js';
import { traced } from '../../lib/logger.js';
import { Icon } from '../common/Icon.jsx';
import { VisualAid } from './VisualAid.jsx';
import { AnalysisNote, ConceptCard, ListSection, ScoreCard } from './ReportParts.jsx';

/**
 * Renders the report (or the "no report" message).
 * @param {{data: {report: object|null, message?: string, saved?: boolean}, topic: string, language: string, onAgain: () => void, onToast: (text: string) => void}} props Report payload from the server, the topic taught, the learner's language, a handler to start over and a toast function.
 * @returns {JSX.Element} The report screen.
 */
export function ReportScreen({ data, topic, language, onAgain, onToast }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: false }); }, []);
  const { report, message, saved } = data;

  /**
   * Copies the study plan to the clipboard and shows a toast.
   * @returns {Promise<void>}
   */
  const copyPlan = traced('report.copyPlan', async function copyPlan() {
    const ok = await copyText(studyPlanText(report));
    onToast(ok ? 'Study plan copied' : 'Could not copy. Select the text and copy it manually.');
  }, 'report');

  if (!report) {
    return (
      <section className="card report empty-report" tabIndex={-1} ref={ref}>
        <h2>Let’s try that again</h2>
        <p className="lede">{message || 'No report is available for this session.'}</p>
        <button className="btn primary" onClick={onAgain}><Icon name="redo" /><span>Start over</span></button>
      </section>
    );
  }

  const concepts = sortConcepts(report.concepts || []);
  return (
    <section className="report" tabIndex={-1} ref={ref} aria-label="Your knowledge-gap report">
      <div className="card"><ScoreCard score={report.understanding_score} headline={report.headline} counts={countByStatus(concepts)} /></div>
      <div className="card"><ListSection title="What you nailed" icon="star" items={report.strengths} /></div>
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
      <div className="card"><VisualAid topic={topic} language={language} report={report} /></div>
      <AnalysisNote meta={report.meta} />
      {saved && <p className="saved-note" role="status"><Icon name="check" />{CONFIG.copy.savedNote}</p>}
      <div className="actions">
        <button className="btn primary" onClick={onAgain}><Icon name="redo" /><span>Teach another topic</span></button>
        <button className="btn ghost" onClick={copyPlan}><Icon name="copy" /><span>Copy study plan</span></button>
      </div>
    </section>
  );
}
