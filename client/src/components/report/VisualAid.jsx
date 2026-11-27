/**
 * VISUAL STUDY AID
 * ================
 *
 * A card at the bottom of the report: "See it as a picture". The learner presses a button and the
 * Gemini image model draws a simple diagram of the topic, emphasising the concepts the report found
 * shaky, wrong or missing. It starts automatically when the report appears (so it is usually ready by the time the
 * learner scrolls down) and runs separately so the report itself is never slowed down. It can be
 * regenerated if the first picture is not clear. The picture can be saved as a PNG.
 *
 * States: idle (button) -> loading (spinner, takes about 10 seconds) -> done (picture + Save / Try again)
 * or error (message + try again).
 *
 * Use cases
 * ---------
 *  - Making the topic easier to understand and study after seeing the gaps in the report.
 */
import { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../../config.js';
import { requestVisual } from '../../lib/visualApi.js';
import { traced } from '../../lib/logger.js';
import { Icon } from '../common/Icon.jsx';

/**
 * Picks the concepts worth drawing: wrong first, then missing, then shaky.
 * @param {{concepts?: {name: string, status: string}[]}} report The report.
 * @returns {string[]} Concept names.
 */
function weakPoints(report) {
  const order = ['wrong', 'missing', 'shaky'];
  return (report.concepts || [])
    .filter((c) => order.includes(c.status))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
    .map((c) => c.name)
    .slice(0, CONFIG.visual.maxPoints);
}

/**
 * Renders the visual study aid card.
 * @param {{topic: string, language: string, report: object}} props Topic taught, learner language and the report.
 * @returns {JSX.Element} The card content.
 */
export function VisualAid({ topic, language, report }) {
  const [state, setState] = useState('idle'); // idle | loading | done | error
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const started = useRef(false);

  /**
   * Requests the picture from the server.
   * @returns {Promise<void>}
   */
  const create = traced('visual.create', async function create() {
    setState('loading');
    setError('');
    try {
      setSrc(await requestVisual({ topic, language, points: weakPoints(report) }));
      setState('done');
    } catch (e) {
      setError(e.message);
      setState('error');
    }
  }, 'visual');

  // Start drawing as soon as the report appears, so the picture is usually ready by the time the learner scrolls here.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    create();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rsec visual-aid">
      <h3><Icon name="bulb" />See it as a picture</h3>
      <p className="lede">A simple diagram of “{topic}”, drawn by Gemini, that stresses the ideas you found hardest. It starts drawing as soon as your report is ready.</p>
      {state === 'loading' && <p className="visual-wait" role="status"><span className="spin" aria-hidden="true" /><span>Drawing your picture… a few seconds.</span></p>}
      {state === 'error' && <p className="err show" role="alert">{error}</p>}
      {state === 'done' && <img className="visual-img" src={src} alt={`Study diagram about ${topic}`} />}
      <div className="actions">
        {state !== 'done' && <button className="btn primary" onClick={create} disabled={state === 'loading'}><Icon name="star" /><span>{state === 'error' ? 'Try again' : state === 'loading' ? 'Drawing…' : 'Create picture'}</span></button>}
        {state === 'done' && <>
          <a className="btn primary" href={src} download={`mentora-${topic.slice(0, 30).replace(/\W+/g, '-').toLowerCase()}.png`}><Icon name="copy" /><span>Save picture</span></a>
          <button className="btn ghost" onClick={create}><Icon name="redo" /><span>Draw again</span></button>
        </>}
      </div>
    </section>
  );
}
