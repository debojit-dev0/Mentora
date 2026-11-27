/**
 * ICON AND SPRITE COMPONENTS
 * ==========================
 *
 * `Sprite` injects the SVG symbol sheet (src/sprite.js) once into the page, hidden from
 * assistive technology. `Icon` draws one symbol by name with `currentColor`, so icons inherit the
 * text colour and follow light/dark themes automatically.
 *
 * Icons are decorative by default (aria-hidden). Buttons that contain only an icon must carry an
 * `aria-label` themselves (the app does this everywhere).
 *
 * Use cases
 * ---------
 *  - <Icon name="mic" /> inside buttons, badges and list items.
 */
import sprite from '../../sprite.js';

/**
 * Hidden SVG sprite sheet; render once near the app root.
 * @returns {JSX.Element} An invisible <svg> holding all <symbol> definitions.
 */
export function Sprite() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sprite }} />;
}

/**
 * Draws a sprite icon.
 * @param {{name: string, className?: string}} props Icon name (without the "i-" prefix) and optional extra class.
 * @returns {JSX.Element} The icon element.
 */
export function Icon({ name, className = '' }) {
  return (
    <svg className={`i ${className}`.trim()} aria-hidden="true" focusable="false">
      <use href={`#i-${name}`} />
    </svg>
  );
}
