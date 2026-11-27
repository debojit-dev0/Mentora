/**
 * APP HEADER (Mentora brand lockup)
 * =================================
 *
 * The top bar shown on every screen. On the left the supplied Mentora logo (`/brand/logo.png`, the M-book-star
 * mark with "Mentora" and "Teach to Understand."), on the right the light/dark theme toggle.
 *
 * The bar is ALWAYS the deep indigo of the icon, in both themes, because the logo's lettering is white
 * with a dark outline: on that background it is clearly visible. If the logo file is missing, a vector
 * mark plus live text is shown instead.
 *
 * Clicking the logo returns to the setup screen.
 *
 * Accessibility: the toggle is a real button with an aria-label, `aria-pressed`, and a 44x44 px hit
 * area.
 *
 * Use cases
 * ---------
 *  - Consistent branding and quick theme switching during a demo on any projector.
 */
import { useState } from 'react';
import { CONFIG } from '../../config.js';
import { BrandMark } from './BrandMark.jsx';
import { Icon } from './Icon.jsx';

/**
 * Renders the header.
 * @param {{theme: 'light'|'dark', onToggleTheme: () => void, onHome: () => void}} props Current theme, toggle handler and a handler returning to the setup screen.
 * @returns {JSX.Element} The header element.
 */
export function Header({ theme, onToggleTheme, onHome }) {
  const [logoBroken, setLogoBroken] = useState(false);
  return (
    <header className="topbar">
      <button className="brand" onClick={onHome} aria-label={`${CONFIG.brand.name}: ${CONFIG.brand.tagline} Go to start`}>
        {logoBroken ? (
          <>
            <BrandMark size={52} />
            <span className="brand-text">
              <span className="brand-name">{CONFIG.brand.name}</span>
              <span className="brand-tag"><i className="bar l" aria-hidden="true" />{CONFIG.brand.tagline}<i className="bar r" aria-hidden="true" /></span>
            </span>
          </>
        ) : (
          <img className="brand-logo" src={CONFIG.brand.logoUrl} alt={`${CONFIG.brand.name}: ${CONFIG.brand.tagline}`} onError={() => setLogoBroken(true)} />
        )}
      </button>
      <button className="iconbtn" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={theme === 'dark'}>
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </button>
    </header>
  );
}
