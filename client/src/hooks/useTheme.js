/**
 * THEME HOOK (light / dark)
 * =========================
 *
 * Manages the colour theme of the app.
 *
 *  - On first visit the theme is the dark Mentora look (deep indigo, matching the icon) so the logo
 *    reads clearly; the student can switch to light at any time.
 *  - Toggling stores the choice in localStorage (key from config.js) so it persists.
 *  - The theme is applied as `data-theme="light|dark"` on <html>; all colours are CSS variables
 *    defined in styles/tokens.css, so components never branch on the theme themselves.
 *
 * Use cases
 * ---------
 *  - Studying at night: dark mode with properly re-tuned contrast (not an inverted light theme).
 */
import { useCallback, useEffect, useState } from 'react';
import { CONFIG } from '../config.js';
import { info, traced } from '../lib/logger.js';

/**
 * Reads the initial theme from storage, defaulting to dark.
 * @returns {'light'|'dark'} The initial theme.
 */
export const readInitialTheme = traced('readInitialTheme', function readInitialTheme() {
  const saved = localStorage.getItem(CONFIG.storage.themeKey);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'dark'; // Mentora's brand colours (deep indigo, matching the icon) are the default look.
}, 'theme');

/**
 * React hook exposing the current theme and a toggle function.
 * @returns {{theme: 'light'|'dark', toggle: () => void}} Current theme and toggle.
 */
export function useTheme() {
  const [theme, setTheme] = useState(readInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      localStorage.setItem(CONFIG.storage.themeKey, next);
      info('theme', 'toggle', { next });
      return next;
    });
  }, []);

  return { theme, toggle };
}
