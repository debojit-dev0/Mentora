/**
 * REPORT BUILDING BLOCKS
 * ======================
 *
 * Small presentational components used by the report screen:
 *
 *  - `ScoreCard`     : the big understanding score ("62/100"), headline, a stacked bar and tally of
 *                      concept statuses (icons + text, never colour alone).
 *  - `ConceptCard`   : one concept of the concept map with its status badge, the evidence quote
 *                      from the student's own words, and the suggested fix.
 *  - `ListSection`   : a titled list (strengths, misconceptions, study next, practice questions).
 *  - `AnalysisNote`  : transparency footer: which models produced the report and how sure
 *                      Gemini Decision 1 was about the score, so the human stays in control of how
 *                      much to trust it.
 *
 * Use cases
 * ---------
 *  - Rendering every part of the structured report returned by the server.
 */
import { CONFIG } from '../../config.js';
import { Icon } from '../common/Icon.jsx';

/**
 * Big score, headline and status tally.
 * @param {{score: number, headline: string, counts: Record<string, number>}} props Score (0-100), one-line headline and counts per status.
 * @returns {JSX.Element} The score card.
 */
export function ScoreCard({ score, headline, counts }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="score-card">
      <div className="score-num" aria-label={`Understanding score ${score} out of 100`}>{score}<small>/100</small></div>
      <div className="score-text">
        <h2>{headline}</h2>
        <div className="bar" role="img" aria-label={CONFIG.statusOrder.map((s) => `${counts[s]} ${CONFIG.statuses[s].label.toLowerCase()}`).join(', ')}>
          {CONFIG.statusOrder.map((s) => <i key={s} className={`s-${s}`} style={{ width: `${(counts[s] / total) * 100}%` }} />)}
        </div>
        <ul className="tally">
          {CONFIG.statusOrder.map((s) => (
            <li key={s} className={`t-${s}`}><Icon name={CONFIG.statuses[s].icon} /><b>{counts[s]}</b> {CONFIG.statuses[s].label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * One concept from the concept map.
 * @param {{concept: {name: string, status: string, evidence: string, fix: string}, index: number}} props The concept and its position (used for the staggered entrance).
 * @returns {JSX.Element} The concept card.
 */
export function ConceptCard({ concept, index }) {
  const st = CONFIG.statuses[concept.status] || CONFIG.statuses.missing;
  return (
    <article className={`concept st-${concept.status}`} style={{ animationDelay: `${index * 55}ms` }}>
      <div className="concept-top">
        <span className="mark"><Icon name={st.icon} /></span>
        <b>{concept.name}</b>
        <span className="badge">{st.label}</span>
      </div>
      {concept.evidence && <blockquote>{concept.evidence}</blockquote>}
      {concept.fix && <p className="fix"><Icon name="arrow" /><span>{concept.fix}</span></p>}
    </article>
  );
}

/**
 * A titled list section.
 * @param {{title: string, icon: string, items: string[], numbered?: boolean}} props Heading, icon name, items and whether to number them.
 * @returns {JSX.Element} The section.
 */
export function ListSection({ title, icon, items, numbered = false }) {
  return (
    <section className="rsec">
      <h3><Icon name={icon} />{title}</h3>
      {items && items.length ? (
        <ol className={`rlist ${numbered ? 'numbered' : ''}`}>{items.map((t, i) => <li key={i}><span>{t}</span></li>)}</ol>
      ) : <p className="help">Nothing here. Nicely done.</p>}
    </section>
  );
}

/**
 * Shows how the report was produced (models, routing reason, confidence).
 * @param {{meta?: {gate: string, model: string, thinkingLevel: string, reason: string, scoreConfidence: number|null}}} props Report meta block from the server.
 * @returns {JSX.Element|null} The note, or null without meta.
 */
export function AnalysisNote({ meta }) {
  if (!meta) return null;
  const lowConfidence = meta.scoreConfidence !== null && meta.scoreConfidence < 0.6;
  return (
    <aside className="note">
      <h3><Icon name="bulb" />How this was analysed</h3>
      <p>
        {meta.gate === 'gemini-decision-1' ? <>Gemini Decision 1 scored your explanation in milliseconds, then </> : <>The gate was unavailable, so </>}
        <b>{meta.model}</b> (thinking: {meta.thinkingLevel}) wrote this report. {meta.reason}.
      </p>
      {meta.scoreConfidence !== null && (
        <p>Score confidence: <b>{Math.round(meta.scoreConfidence * 100)}%</b>{lowConfidence ? '. Treat the number as a rough guide and teach a little longer for a sharper reading.' : '.'}</p>
      )}
    </aside>
  );
}
