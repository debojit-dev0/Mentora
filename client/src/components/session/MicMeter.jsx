/**
 * MICROPHONE LEVEL METER
 * ======================
 *
 * Five small bars that bounce with the loudness of the student's voice, so the student can see
 * the app is hearing them (and notice immediately when they are muted).
 *
 * Performance: the loudness is written by the session hook into the CSS custom property `--amp`
 * on this element through a ref, so audio frames never cause React re-renders. Each bar scales
 * with `--amp` multiplied by its own factor (`--k`), purely in CSS.
 *
 * Use cases
 * ---------
 *  - Confidence that the microphone works before and during the explanation.
 */
const FACTORS = [0.55, 0.9, 1.3, 0.9, 0.55];

/**
 * Renders the meter.
 * @param {{meterRef: React.RefObject<HTMLElement>, muted: boolean}} props Ref the hook writes `--amp` into, and whether the mic is muted (bars go flat).
 * @returns {JSX.Element} The meter element.
 */
export function MicMeter({ meterRef, muted }) {
  return (
    <span className={`meter ${muted ? 'is-muted' : ''}`} ref={meterRef} aria-hidden="true">
      {FACTORS.map((k, i) => <i key={i} style={{ '--k': k }} />)}
    </span>
  );
}
